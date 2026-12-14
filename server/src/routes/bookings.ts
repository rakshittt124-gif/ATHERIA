import { Router } from 'express';
import { z } from 'zod';
import { ah } from '../middleware/http.js';
import { requireAuth, requireRole, type AuthedUser } from '../middleware/auth.js';
import { query, tx } from '../db/pool.js';
import { badRequest, conflict, forbidden, notFound, HttpError } from '../lib/errors.js';
import { bookingReference } from '../lib/ids.js';
import { splitAmount } from '../lib/money.js';
import { BOOKING_SELECT, booking as serializeBooking } from '../lib/serialize.js';
import { createGatewayOrder, expireStaleHolds, refundPaymentRow } from '../lib/payments.js';
import { audit } from '../lib/audit.js';
import { config } from '../config.js';

export const bookingsRouter = Router();
bookingsRouter.use(requireAuth);

export async function loadBookingFor(user: AuthedUser, id: string) {
  if (!z.string().uuid().safeParse(id).success) throw notFound('Booking not found.');
  const { rows } = await query(`${BOOKING_SELECT} where b.id = $1`, [id]);
  const b = rows[0];
  if (!b) throw notFound('Booking not found.');
  const isClient = b.client_id === user.id;
  const isTherapist = b.therapist_user_id === user.id;
  if (!isClient && !isTherapist && user.role !== 'admin') throw notFound('Booking not found.');
  return { row: b, isClient, isTherapist };
}

function checkoutFor(b: any, payment: { provider: string; order_id: string }, user: AuthedUser) {
  return {
    provider: payment.provider,
    orderId: payment.order_id,
    keyId: payment.provider === 'razorpay' ? config.RAZORPAY_KEY_ID : null,
    amountPaise: b.amount_paise,
    currency: 'INR',
    holdExpiresAt: b.held_until,
    prefill: { name: user.fullName, email: user.email }
  };
}

const createSchema = z.object({
  slotId: z.string().uuid('Choose a time slot.'),
  note: z.string().trim().max(1000).optional(),
  sessionMode: z.enum(['online', 'in_person']).default('online')
});

bookingsRouter.post(
  '/',
  requireRole('client'),
  ah(async (req, res) => {
    const input = createSchema.parse(req.body);
    const user = req.user!;

    const created = await tx(async (db) => {
      await expireStaleHolds(db, input.slotId);
      const { rows } = await db.query(
        `select s.*, t.fee_paise, t.verification_status, t.razorpay_account_id, t.user_id as therapist_user_id, t.session_modes
         from availability_slots s join therapist_profiles t on t.id = s.therapist_id
         where s.id = $1 for update of s`,
        [input.slotId]
      );
      const slot = rows[0];
      if (!slot || slot.verification_status !== 'verified') throw notFound('That slot is no longer available.');
      if (slot.therapist_user_id === user.id) throw badRequest('You cannot book yourself.');
      if (new Date(slot.starts_at).getTime() < Date.now() + 60 * 60 * 1000) {
        throw conflict('Sessions must be booked at least an hour in advance.');
      }
      if (slot.status !== 'open') throw conflict('Someone just reserved this slot. Please pick another time.');
      if (!slot.session_modes.includes(input.sessionMode)) {
        throw badRequest(input.sessionMode === 'in_person' ? 'This therapist only sees people online.' : 'This therapist only sees people in person.');
      }

      const { therapistPayoutPaise, platformFeePaise } = splitAmount(slot.fee_paise, config.PLATFORM_COMMISSION_BPS);
      const heldUntil = new Date(Date.now() + config.SLOT_HOLD_MINUTES * 60 * 1000);
      await db.query(`update availability_slots set status = 'held', held_until = $2 where id = $1`, [slot.id, heldUntil]);
      const { rows: bRows } = await db.query(
        `insert into bookings(reference, client_id, therapist_id, slot_id, starts_at, ends_at, note,
           amount_paise, therapist_payout_paise, platform_fee_paise, commission_bps, session_mode)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning *`,
        [
          bookingReference(), user.id, slot.therapist_id, slot.id, slot.starts_at, slot.ends_at, input.note ?? null,
          slot.fee_paise, therapistPayoutPaise, platformFeePaise, config.PLATFORM_COMMISSION_BPS, input.sessionMode
        ]
      );
      return { ...bRows[0], held_until: heldUntil, razorpay_account_id: slot.razorpay_account_id };
    });

    let order;
    try {
      order = await createGatewayOrder(created);
    } catch (err) {
      req.log.error({ err }, 'order creation failed');
      await tx(async (db) => {
        await db.query(`update bookings set status = 'expired', updated_at = now() where id = $1`, [created.id]);
        await db.query(`update availability_slots set status = 'open', held_until = null where id = $1`, [created.slot_id]);
      });
      throw new HttpError(502, 'The payment provider is unavailable right now. Please try again.', 'gateway_error');
    }
    await query(
      `insert into payments(booking_id, provider, order_id, amount_paise, transfer_ids) values ($1,$2,$3,$4,$5)`,
      [created.id, order.provider, order.orderId, created.amount_paise, order.transferIds]
    );
    await audit(user.id, 'booking.created', 'booking', created.id, { reference: created.reference });

    const { row } = await loadBookingFor(user, created.id);
    res.status(201).json({
      booking: serializeBooking(row),
      checkout: checkoutFor(created, { provider: order.provider, order_id: order.orderId }, user)
    });
  })
);

/** Resume checkout for a booking still awaiting payment (e.g. after a page refresh). */
bookingsRouter.get(
  '/:id/checkout',
  ah(async (req, res) => {
    const { row, isClient } = await loadBookingFor(req.user!, req.params.id);
    if (!isClient) throw forbidden();
    const { rows } = await query(
      `select p.*, s.held_until from payments p join availability_slots s on s.id = $2
       where p.booking_id = $1 order by p.created_at desc limit 1`,
      [row.id, row.slot_id]
    );
    const p = rows[0];
    const live = row.status === 'pending_payment' && p?.held_until && new Date(p.held_until) > new Date();
    res.json({
      booking: serializeBooking(row),
      checkout: live ? checkoutFor({ ...row, held_until: p.held_until }, p, req.user!) : null
    });
  })
);

bookingsRouter.get(
  '/:id',
  ah(async (req, res) => {
    const { row } = await loadBookingFor(req.user!, req.params.id);
    res.json({ booking: serializeBooking(row) });
  })
);

bookingsRouter.get(
  '/',
  ah(async (req, res) => {
    const user = req.user!;
    const filter =
      user.role === 'therapist'
        ? 'where t.user_id = $1'
        : user.role === 'admin'
          ? 'where $1::uuid is not null'
          : 'where b.client_id = $1';
    const { rows } = await query(
      `${BOOKING_SELECT} ${filter} and b.status <> 'expired' order by b.starts_at desc limit 200`,
      [user.id]
    );
    res.json({ bookings: rows.map(serializeBooking) });
  })
);

const cancelSchema = z.object({ reason: z.string().trim().max(300).optional() });

bookingsRouter.post(
  '/:id/cancel',
  ah(async (req, res) => {
    const input = cancelSchema.parse(req.body ?? {});
    const { row, isClient, isTherapist } = await loadBookingFor(req.user!, req.params.id);
    if (!isClient && !isTherapist && req.user!.role !== 'admin') throw forbidden();
    if (!['pending_payment', 'confirmed'].includes(row.status)) throw conflict('This booking can no longer be cancelled.');

    const hoursToStart = (new Date(row.starts_at).getTime() - Date.now()) / 3_600_000;
    if (row.status === 'confirmed' && isClient && hoursToStart < config.CANCELLATION_WINDOW_HOURS) {
      throw conflict(
        `Sessions can be cancelled for a full refund up to ${config.CANCELLATION_WINDOW_HOURS} hours before they start. Please message your therapist.`
      );
    }
    if (row.status === 'confirmed' && hoursToStart < 0) throw conflict('This session has already started.');

    const paymentRow = await tx(async (db) => {
      await db.query(
        `update bookings set status = 'cancelled', cancelled_at = now(), cancel_reason = $2, updated_at = now() where id = $1`,
        [row.id, input.reason ?? (isTherapist ? 'cancelled_by_therapist' : 'cancelled_by_client')]
      );
      await db.query(`update availability_slots set status = 'open', held_until = null where id = $1 and starts_at > now()`, [row.slot_id]);
      const { rows } = await db.query(
        `select id from payments where booking_id = $1 and status = 'captured' order by created_at desc limit 1`,
        [row.id]
      );
      await audit(req.user!.id, 'booking.cancelled', 'booking', row.id, { reason: input.reason }, db);
      return rows[0];
    });
    if (paymentRow) await refundPaymentRow(paymentRow.id, 'booking_cancelled');

    const { row: fresh } = await loadBookingFor(req.user!, row.id);
    res.json({ booking: serializeBooking(fresh), refunded: Boolean(paymentRow) });
  })
);

bookingsRouter.post(
  '/:id/complete',
  ah(async (req, res) => {
    const { row, isTherapist } = await loadBookingFor(req.user!, req.params.id);
    if (!isTherapist && req.user!.role !== 'admin') throw forbidden();
    if (row.status !== 'confirmed') throw conflict('Only confirmed sessions can be marked complete.');
    if (new Date(row.starts_at) > new Date()) throw conflict('This session has not started yet.');
    await query(`update bookings set status = 'completed', updated_at = now() where id = $1`, [row.id]);
    await audit(req.user!.id, 'booking.completed', 'booking', row.id);
    const { row: fresh } = await loadBookingFor(req.user!, row.id);
    res.json({ booking: serializeBooking(fresh) });
  })
);

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional()
});

bookingsRouter.post(
  '/:id/review',
  ah(async (req, res) => {
    const input = reviewSchema.parse(req.body);
    const { row, isClient } = await loadBookingFor(req.user!, req.params.id);
    if (!isClient) throw forbidden();
    if (row.status !== 'completed') throw conflict('You can leave a review after your session is complete.');
    await query(
      `insert into reviews(booking_id, therapist_id, client_id, rating, comment) values ($1,$2,$3,$4,$5)
       on conflict (booking_id) do update set rating = excluded.rating, comment = excluded.comment`,
      [row.id, row.therapist_id, req.user!.id, input.rating, input.comment ?? null]
    );
    res.status(201).json({ ok: true });
  })
);
