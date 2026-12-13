import { Router } from 'express';
import { z } from 'zod';
import { ah } from '../middleware/http.js';
import { requireAuth } from '../middleware/auth.js';
import { query } from '../db/pool.js';
import { notFound } from '../lib/errors.js';
import { checkSessionAccess } from '../lib/sessionAccess.js';
import { config } from '../config.js';

export const sessionsRouter = Router();
sessionsRouter.use(requireAuth);

const idSchema = z.string().uuid();

sessionsRouter.get(
  '/:bookingId',
  ah(async (req, res) => {
    if (!idSchema.safeParse(req.params.bookingId).success) throw notFound();
    const access = await checkSessionAccess(req.user!.id, req.params.bookingId);
    if (access.reason === 'not_found' || access.reason === 'not_participant') throw notFound('Session not found.');
    const b = access.booking;
    const notes = await query('select body, updated_at from session_notes where booking_id = $1 and author_id = $2', [
      b.id,
      req.user!.id
    ]);
    res.json({
      session: {
        bookingId: b.id,
        reference: b.reference,
        status: b.status,
        startsAt: b.starts_at,
        endsAt: b.ends_at,
        opensAt: access.opensAt,
        closesAt: access.closesAt,
        role: access.role,
        canJoin: access.allowed,
        blockedReason: access.allowed ? null : access.reason,
        counterpart: access.role === 'client' ? b.therapist_name : b.client_name,
        iceServers: JSON.parse(config.ICE_SERVERS)
      },
      notes: { body: notes.rows[0]?.body ?? '', updatedAt: notes.rows[0]?.updated_at ?? null }
    });
  })
);

sessionsRouter.put(
  '/:bookingId/notes',
  ah(async (req, res) => {
    if (!idSchema.safeParse(req.params.bookingId).success) throw notFound();
    const { body } = z.object({ body: z.string().max(20000) }).parse(req.body);
    const access = await checkSessionAccess(req.user!.id, req.params.bookingId);
    if (access.reason === 'not_found' || access.reason === 'not_participant') throw notFound('Session not found.');
    const { rows } = await query(
      `insert into session_notes(booking_id, author_id, body) values ($1,$2,$3)
       on conflict (booking_id, author_id) do update set body = excluded.body, updated_at = now()
       returning updated_at`,
      [req.params.bookingId, req.user!.id, body]
    );
    res.json({ updatedAt: rows[0].updated_at });
  })
);
