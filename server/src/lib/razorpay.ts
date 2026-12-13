import crypto from 'node:crypto';
import { config } from '../config.js';

const API = 'https://api.razorpay.com/v1';

function authHeader() {
  const token = Buffer.from(`${config.RAZORPAY_KEY_ID}:${config.RAZORPAY_KEY_SECRET}`).toString('base64');
  return `Basic ${token}`;
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: authHeader(), 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  const json = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) {
    const msg = json?.error?.description ?? `Razorpay ${method} ${path} failed with ${res.status}`;
    throw new Error(msg);
  }
  return json as T;
}

export interface RazorpayTransfer {
  account: string;
  amount: number;
  currency: 'INR';
  notes?: Record<string, string>;
  on_hold?: boolean;
  on_hold_until?: number;
}

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  status: string;
  transfers?: { id: string }[];
}

export function createOrder(input: {
  amountPaise: number;
  receipt: string;
  notes: Record<string, string>;
  transfers?: RazorpayTransfer[];
}) {
  return call<RazorpayOrder>('POST', '/orders', {
    amount: input.amountPaise,
    currency: 'INR',
    receipt: input.receipt,
    notes: input.notes,
    ...(input.transfers?.length ? { transfers: input.transfers } : {})
  });
}

export function refundPayment(paymentId: string, amountPaise: number, notes: Record<string, string>) {
  // reverse_all reverses any Route transfers made from this payment, so the therapist share is pulled back too.
  return call<{ id: string }>('POST', `/payments/${paymentId}/refund`, {
    amount: amountPaise,
    reverse_all: 1,
    notes
  });
}

function safeEqualHex(a: string, b: string) {
  const ab = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/** Signature returned to Checkout's handler: HMAC_SHA256(order_id|payment_id, key_secret). */
export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string, secret: string) {
  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  return safeEqualHex(expected, signature);
}

/** Webhook signature: HMAC_SHA256(raw request body, webhook secret). */
export function verifyWebhookSignature(rawBody: Buffer, signature: string, secret: string) {
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEqualHex(expected, signature);
}
