import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import { config, isProd } from './config.js';
import { attachUser } from './middleware/auth.js';
import { errorHandler, originGuard } from './middleware/http.js';
import { authRouter } from './routes/auth.js';
import { therapistsRouter } from './routes/therapists.js';
import { bookingsRouter } from './routes/bookings.js';
import { paymentsRouter, webhookHandler } from './routes/payments.js';
import { therapistRouter } from './routes/therapist.js';
import { sessionsRouter } from './routes/sessions.js';
import { adminRouter } from './routes/admin.js';
import { metaRouter } from './routes/meta.js';
import { pool } from './db/pool.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    pinoHttp({
      enabled: config.NODE_ENV !== 'test',
      redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'],
      autoLogging: { ignore: (req) => req.url === '/api/health' }
    })
  );
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", 'https://checkout.razorpay.com'],
          frameSrc: ["'self'", 'https://api.razorpay.com', 'https://checkout.razorpay.com'],
          connectSrc: ["'self'", 'https://lumberjack.razorpay.com', 'wss:', 'ws:'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          mediaSrc: ["'self'", 'blob:'],
          upgradeInsecureRequests: isProd ? [] : null
        }
      },
      crossOriginEmbedderPolicy: false
    })
  );
  app.use(cors({ origin: config.WEB_ORIGIN, credentials: true }));

  // Webhook needs the raw body, so it is mounted before the JSON parser.
  app.post('/api/payments/webhook', ...webhookHandler);

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(originGuard);
  app.use(attachUser);

  app.get('/api/health', async (_req, res) => {
    await pool.query('select 1');
    res.json({ ok: true });
  });
  app.use('/api/meta', metaRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/therapists', therapistsRouter);
  app.use('/api/bookings', bookingsRouter);
  app.use('/api/payments', paymentsRouter);
  app.use('/api/therapist', therapistRouter);
  app.use('/api/sessions', sessionsRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api', (_req, res) => res.status(404).json({ error: { code: 'not_found', message: 'Not found.' } }));

  // Optionally serve the built SPA from the same origin (single-container deploy).
  if (config.WEB_DIST_DIR && fs.existsSync(config.WEB_DIST_DIR)) {
    const dist = path.resolve(config.WEB_DIST_DIR);
    // Hashed bundles never change, so cache them forever; everything else revalidates.
    app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
    app.use(express.static(dist, { maxAge: isProd ? '1h' : 0, index: false }));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
