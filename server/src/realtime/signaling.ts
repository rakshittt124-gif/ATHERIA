import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import { parse as parseCookie } from './cookie.js';
import { COOKIE_NAME } from '../lib/auth.js';
import { loadUserFromToken, type AuthedUser } from '../middleware/auth.js';
import { checkSessionAccess } from '../lib/sessionAccess.js';
import { config } from '../config.js';

interface SocketData {
  user: AuthedUser;
  bookingId?: string;
  role?: 'client' | 'therapist';
}

/**
 * WebRTC signalling for 1:1 session rooms. Media flows peer-to-peer (DTLS-SRTP);
 * the server only relays SDP/ICE and small in-room events, and never stores them.
 */
export function attachSignaling(server: HttpServer) {
  const io = new Server<any, any, any, SocketData>(server, {
    path: '/ws',
    cors: { origin: config.WEB_ORIGIN, credentials: true },
    maxHttpBufferSize: 64 * 1024
  });

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookie(socket.handshake.headers.cookie ?? '');
      const user = await loadUserFromToken(cookies[COOKIE_NAME]);
      if (!user) return next(new Error('unauthorized'));
      socket.data.user = user;
      next();
    } catch (err) {
      next(err as Error);
    }
  });

  io.on('connection', (socket: Socket<any, any, any, SocketData>) => {
    let closeTimer: NodeJS.Timeout | undefined;

    socket.on('join', async (msg: { bookingId?: string }, ack?: (r: unknown) => void) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      if (!msg?.bookingId || typeof msg.bookingId !== 'string') return reply({ ok: false, reason: 'bad_request' });
      const access = await checkSessionAccess(socket.data.user.id, msg.bookingId).catch(() => null);
      if (!access?.allowed) return reply({ ok: false, reason: access?.reason ?? 'error' });

      const room = `session:${msg.bookingId}`;
      // One live connection per participant: a newer tab replaces an older one.
      for (const other of await io.in(room).fetchSockets()) {
        if (other.data.user.id === socket.data.user.id) {
          other.emit('replaced');
          other.disconnect(true);
        }
      }
      const peers = await io.in(room).fetchSockets();
      if (peers.length >= 2) return reply({ ok: false, reason: 'room_full' });

      socket.data.bookingId = msg.bookingId;
      socket.data.role = access.role;
      await socket.join(room);
      socket.to(room).emit('peer-joined', { role: access.role, name: socket.data.user.fullName });
      reply({ ok: true, role: access.role, peerPresent: peers.length > 0, polite: access.role === 'client' });

      const msLeft = access.closesAt!.getTime() - Date.now();
      closeTimer = setTimeout(() => {
        socket.emit('session-closed');
        socket.disconnect(true);
      }, Math.max(0, Math.min(msLeft, 2 ** 31 - 1)));
    });

    const relay = (event: string) =>
      socket.on(event, (payload: unknown) => {
        const bookingId = socket.data.bookingId;
        if (!bookingId) return;
        socket.to(`session:${bookingId}`).emit(event, payload);
      });
    relay('signal'); // { description } | { candidate }
    relay('media-state'); // { cam, mic }
    relay('breath'); // { active, startedAt } shared guided breathing
    socket.on('chat', (payload: { text?: string }) => {
      const bookingId = socket.data.bookingId;
      const text = typeof payload?.text === 'string' ? payload.text.slice(0, 2000) : '';
      if (!bookingId || !text.trim()) return;
      socket.to(`session:${bookingId}`).emit('chat', { text, from: socket.data.role, at: new Date().toISOString() });
    });

    socket.on('disconnect', () => {
      if (closeTimer) clearTimeout(closeTimer);
      if (socket.data.bookingId) socket.to(`session:${socket.data.bookingId}`).emit('peer-left');
    });
  });

  return io;
}
