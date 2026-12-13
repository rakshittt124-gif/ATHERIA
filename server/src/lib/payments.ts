import type { PoolClient } from 'pg';
import { config } from '../config.js';
import { pool, query, tx } from '../db/pool.js';
import { audit } from './audit.js';
import * as rzp from './razorpay.js';

/** Release holds and expire unpaid bookings whose payment window has closed. Safe to run any time. */
export async function expireStaleHolds(db: PoolClient | typeof pool = pool, slotId?: string) {
  const slotFilter = slotId ? 'and b.slot_id = $1' : '';
  const params = slotId ? [slotId] : [];
  await db.query(
    `update bookings b set status = 'expired', updated_at = now()
     from availability_slots s
     where s.id = b.slot_id and b.status = 'pending_payment'
       and s.status = 'held' and s.held_until < now() ${slotFilter}`,
    params
  );
  await db.query(
    `update availability_slots s set status = 'open', held_until = null
     where s.status = 'held' and s.held_until < now() ${slotId ? 'and s.id = $1' : ''}
       and not exists (select 1 from bookings b where b.slot_id = s.id and b.status in ('confirmed','completed'))`,
    params
  );
}

/**
 * Mark a payment captured and confirm its booking. Idempotent: called from the Checkout callback,
 * from webhooks and (in mock mode) from the simulator, in any order and any number of times.
 * If the slot was lost while the client paid late, the booking is cancelled and refunded.
 */
export async function capturePayment(orderId: string, paymentId: string, raw: unknown) {
  const outcome = await tx(async (db) => {
    const { rows: pRows } = await db.query('select * from payments where order_id = $1 for update', [orderId]);
    const payment = pRows[0];
    if (!payment) return { kind: 'unknown_order' as const };
    if (payment.status === 'captured' || payment.status === 'refunded') {
      return { kind: 'already' as const, bookingId: payment.booking_id };
    }
    await db.query(
      `update payments set status = 'captured', payment_id = $2, raw = $3, updated_at = now() where id = $1`,
      [payment.id, paymentId, JSON.stringify(raw ?? {})]
    );
    const { rows: bRows } = await db.query('select * from bookings where id = $1 for update', [payment.booking_id]);
    const booking = bRows[0];
    const { rows: sRows } = await db.query('select * from availability_slots where id = $1 for update', [booking.slot_id]);
    const slot = sRows[0];

    if (booking.status === 'pending_payment' || booking.status === 'expired') {
      const { rowCount: taken } = await db.query(
        `select 1 from bookings where slot_id = $1 and id <> $2 and status in ('pending_payment','confirmed','completed')`,
        [slot.id, booking.id]
      );
      if (taken) {
        await db.query(
          `update bookings set status = 'cancelled', cancelled_at = now(), cancel_reason = 'slot_unavailable', updated_at = now() where id = $1`,
          [booking.id]
        );
        return { kind: 'refund_needed' as const, bookingId: booking.id, paymentRowId: payment.id, amount: payment.amount_paise };
      }
      await db.query(`update bookings set status = 'confirmed', updated_at = now() where id = $1`, [booking.id]);
      await db.query(`update availability_slots set status = 'booked', held_until = null where id = $1`, [slot.id]);
      await audit(null, 'booking.confirmed', 'booking', booking.id, { orderId, paymentId }, db);
      return { kind: 'confirmed' as const, bookingId: booking.id };
    }
    return { kind: 'already' as const, bookingId: booking.id };
  });

  if (outcome.kind === 'refund_needed') {
    await refundPaymentRow(outcome.paymentRowId, 'slot_unavailable');
  }
  return outcome;
}

export async function refundPaymentRow(paymentRowId: string, reason: string) {
  const { rows } = await query('select * from payments where id = $1', [paymentRowId]);
  const p = rows[0];
  if (!p || p.status !== 'captured') return;
  let refundId = `rfnd_mock_${Date.now()}`;
  if (p.provider === 'razorpay') {
    const refund = await rzp.refundPayment(p.payment_id, p.amount_paise, { reason });
    refundId = refund.id;
  }
  await query(`update payments set status = 'refunded', refund_id = $2, updated_at = now() where id = $1`, [p.id, refundId]);
  await audit(null, 'payment.refunded', 'payment', p.id, { reason, refundId });
}

/** Create the gateway order for a booking (outside any DB transaction: this is a network call). */
export async function createGatewayOrder(b: {
  id: string;
  reference: string;
  amount_paise: number;
  therapist_payout_paise: number;
  ends_at: Date;
  razorpay_account_id: string | null;
}) {
  if (config.PAYMENTS_MODE === 'mock') {
    return { provider: 'mock' as const, orderId: `order_mock_${b.reference}_${Date.now().toString(36)}`, transferIds: [] };
  }
  // Route: send the therapist share to their linked account, held until 24h after the session ends
  // so cancellations/no-shows can still be reversed before money settles.
  const transfers: rzp.RazorpayTransfer[] = b.razorpay_account_id
    ? [
        {
          account: b.razorpay_account_id,
          amount: b.therapist_payout_paise,
          currency: 'INR',
          notes: { booking: b.reference },
          on_hold: true,
          on_hold_until: Math.floor(new Date(b.ends_at).getTime() / 1000) + 24 * 3600
        }
      ]
    : [];
  const order = await rzp.createOrder({
    amountPaise: b.amount_paise,
    receipt: b.reference,
    notes: { booking_id: b.id, reference: b.reference },
    transfers
  });
  return { provider: 'razorpay' as const, orderId: order.id, transferIds: (order.transfers ?? []).map((t) => t.id) };
}
