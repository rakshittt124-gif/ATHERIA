import express, { Router } from 'express';
import { z } from 'zod';
import { ah } from '../middleware/http.js';
import { requireAuth } from '../middleware/auth.js';
import { query } from '../db/pool.js';
import { badRequest, forbidden, notFound, unauthorized } from '../lib/errors.js';
import { capturePayment } from '../lib/payments.js';
import { verifyCheckoutSignature, verifyWebhookSignature } from '../lib/razorpay.js';
import { loadBookingFor } from './bookings.js';
import { booking as serializeBooking } from '../lib/serialize.js';
import { config } from '../config.js';

export const paymentsRouter = Router();

const verifySchema = z.object({
  bookingId: z.string().uuid(),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1)
});

/** Called by the browser after Razorpay Checkout succeeds. The signature proves the payment is genuine. */
paymentsRouter.post(
  '/verify',
  requireAuth,
  ah(async (req, res) => {
    const input = verifySchema.parse(req.body);
    const { row, isClient } = await loadBookingFor(req.user!, input.bookingId);
    if (!isClient) throw forbidden();
    const { rows } = await query('select * from payments where order_id = $1 and booking_id = $2', [
      input.razorpay_order_id,
      row.id
    ]);
    if (!rows[0] || rows[0].provider !== 'razorpay') throw notFound('Payment not found.');
    if (!verifyCheckoutSignature(input.razorpay_order_id, input.razorpay_payment_id, input.razorpay_signature, config.RAZORPAY_KEY_SECRET!)) {
      throw badRequest('Payment signature could not be verified.');
    }
    const outcome = await capturePayment(input.razorpay_order_id, input.razorpay_payment_id, { source: 'checkout' });
    const { row: fresh } = await loadBookingFor(req.user!, row.id);
    res.json({ booking: serializeBooking(fresh), outcome: outcome.kind });
  })
);

/** Development-only simulator that stands in for Razorpay Checkout. Disabled unless PAYMENTS_MODE=mock. */
paymentsRouter.post(
  '/mock/complete',
  requireAuth,
  ah(async (req, res) => {
    if (config.PAYMENTS_MODE !== 'mock') throw notFound();
    const { bookingId } = z.object({ bookingId: z.string().uuid() }).parse(req.body);
    const { row, isClient } = await loadBookingFor(req.user!, bookingId);
    if (!isClient) throw forbidden();
    const { rows } = await query(
      `select * from payments where booking_id = $1 and provider = 'mock' order by created_at desc limit 1`,
      [row.id]
    );
    if (!rows[0]) throw notFound('Payment not found.');
    const outcome = await capturePayment(rows[0].order_id, `pay_mock_${Date.now().toString(36)}`, { source: 'mock' });
    const { row: fresh } = await loadBookingFor(req.user!, row.id);
    res.json({ booking: serializeBooking(fresh), outcome: outcome.kind });
  })
);

/**
 * Razorpay webhook. Mounted with a raw body parser so the HMAC is computed over the exact bytes sent.
 * Configure in Razorpay Dashboard → Webhooks with events: payment.captured, payment.failed, refund.processed.
 */
export const webhookHandler = [
  express.raw({ type: 'application/json', limit: '1mb' }),
  ah(async (req, res) => {
    const secret = config.RAZORPAY_WEBHOOK_SECRET;
    const signature = req.get('x-razorpay-signature');
    if (!secret || !signature || !Buffer.isBuffer(req.body)) throw unauthorized('Invalid webhook.');
    if (!verifyWebhookSignature(req.body, signature, secret)) throw unauthorized('Invalid webhook signature.');

    const payload = JSON.parse(req.body.toString('utf8'));
    const eventId = req.get('x-razorpay-event-id') ?? `${payload.event}:${payload.created_at}:${payload.payload?.payment?.entity?.id}`;
    const inserted = await query(
      `insert into webhook_events(id, provider, event, payload) values ($1,'razorpay',$2,$3) on conflict do nothing`,
      [eventId, payload.event, payload]
    );
    if (!inserted.rowCount) return res.json({ ok: true, duplicate: true });

    const payment = payload.payload?.payment?.entity;
    switch (payload.event) {
      case 'payment.captured':
      case 'order.paid':
        if (payment?.order_id) await capturePayment(payment.order_id, payment.id, payment);
        break;
      case 'payment.failed':
        if (payment?.order_id) {
          await query(
            `update payments set status = 'failed', payment_id = coalesce(payment_id, $2), raw = $3, updated_at = now()
             where order_id = $1 and status = 'created'`,
            [payment.order_id, payment.id, payment]
          );
        }
        break;
      case 'refund.processed': {
        const refund = payload.payload?.refund?.entity;
        if (refund?.payment_id) {
          await query(
            `update payments set status = 'refunded', refund_id = $2, updated_at = now() where payment_id = $1`,
            [refund.payment_id, refund.id]
          );
        }
        break;
      }
    }
    res.json({ ok: true });
  })
];
