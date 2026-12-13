import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodError, type ZodTypeAny, type z } from 'zod';
import { HttpError, forbidden } from '../lib/errors.js';
import { config } from '../config.js';

/** Wrap an async handler so rejections reach the error middleware. */
export const ah =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };

export function parse<S extends ZodTypeAny>(schema: S, data: unknown): z.infer<S> {
  return schema.parse(data);
}

/**
 * CSRF defence for cookie auth: state-changing requests from a browser must carry an Origin
 * (or Referer) that matches the web app. Combined with SameSite=Lax cookies this blocks cross-site forms.
 */
export function originGuard(req: Request, _res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.path.startsWith('/api/payments/webhook')) return next(); // server-to-server, signed
  const origin = req.get('origin') ?? (req.get('referer') ? new URL(req.get('referer')!).origin : undefined);
  if (!origin) return next(); // non-browser clients (curl, server-side) send no Origin
  const allowed = new Set([config.WEB_ORIGIN, `${req.protocol}://${req.get('host')}`]);
  if (!allowed.has(origin)) return next(forbidden('Cross-site request blocked.'));
  next();
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: { code: 'validation_error', message: err.issues[0]?.message ?? 'Invalid input.', issues: err.issues }
    });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  }
  const status = (err as { status?: number; statusCode?: number })?.status ?? (err as { statusCode?: number })?.statusCode;
  if (status && status >= 400 && status < 500) {
    return res.status(status).json({ error: { code: 'client_error', message: status === 404 ? 'Not found.' : 'Bad request.' } });
  }
  const pgCode = (err as { code?: string })?.code;
  if (pgCode === '23505') {
    return res.status(409).json({ error: { code: 'conflict', message: 'That already exists.' } });
  }
  req.log?.error({ err }, 'unhandled error');
  res.status(500).json({ error: { code: 'internal', message: 'Something went wrong on our side.' } });
}
