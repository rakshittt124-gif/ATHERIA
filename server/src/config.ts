import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().default('postgres://aetheria:aetheria@localhost:5432/aetheria'),
  DATABASE_SSL: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  WEB_ORIGIN: z.string().default('http://localhost:5173'),
  /** Platform commission in basis points. 1000 = 10%. */
  PLATFORM_COMMISSION_BPS: z.coerce.number().int().min(0).max(5000).default(1000),
  /** "razorpay" talks to the real API; "mock" simulates checkout for local development. */
  PAYMENTS_MODE: z.enum(['razorpay', 'mock']).default('mock'),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  /** Minutes a slot is held while the client completes payment. */
  SLOT_HOLD_MINUTES: z.coerce.number().int().default(10),
  /** Hours before start when a client may still cancel for a full refund. */
  CANCELLATION_WINDOW_HOURS: z.coerce.number().int().default(24),
  /** JSON array of RTCIceServer objects; defaults to a public STUN server. */
  ICE_SERVERS: z.string().default('[{"urls":"stun:stun.l.google.com:19302"}]'),
  /** Absolute path to the built web app; when set the API also serves it. */
  WEB_DIST_DIR: z.string().optional(),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(12).optional()
});

// Treat empty values (e.g. `RAZORPAY_KEY_ID=`) as unset.
const env = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== undefined && v !== ''));
const parsed = schema.safeParse(env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const config = parsed.data;

if (config.NODE_ENV === 'production') {
  if (config.PAYMENTS_MODE === 'mock') {
    console.error('PAYMENTS_MODE=mock is not allowed in production.');
    process.exit(1);
  }
}
if (config.PAYMENTS_MODE === 'razorpay') {
  if (!config.RAZORPAY_KEY_ID || !config.RAZORPAY_KEY_SECRET || !config.RAZORPAY_WEBHOOK_SECRET) {
    console.error('PAYMENTS_MODE=razorpay requires RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET.');
    process.exit(1);
  }
}

export const isProd = config.NODE_ENV === 'production';
