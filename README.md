# Orbmind: private therapy, offline or online

**Status: prototype.** Live demo: https://orbmind-app.vercel.app (fictional therapists, simulated payments). Testing and launch come after funding.

A full-stack marketplace where clients in India find verified therapists near them (or anywhere, online) and book private 1:1 sessions, in person at the therapist's practice or over encrypted video, with transparent fees and a 90/10 payout split.

| | |
|---|---|
| **Web** | React 19, Vite, Tailwind CSS 4, Motion (animations), Lenis (smooth scroll), Three.js (shader orb), TanStack Query |
| **API** | Node 22, Express, PostgreSQL, Zod, JWT in httpOnly cookies, Socket.IO (WebRTC signalling) |
| **Payments** | Razorpay Orders + Checkout + Route (automatic 90% transfer to the therapist's linked account), signed webhooks, refunds |
| **Video** | Peer-to-peer WebRTC (DTLS-SRTP), "perfect negotiation", screen share, ICE restart; nothing recorded |

## What's in the box

**Clients:** search by area, city or 6-digit PIN code (or "use my location") to see therapists nearby, sorted by distance, with a radius filter (5–50 km or any), an in-person / online filter and an animated radar map → filter by concern, language, fee → pick in person or video and a slot (held for 10 min) → pay → go to the clinic (address + directions on the booking and in the calendar file) or join the session room from the browser → private notes, shared breathing guide, ephemeral chat, ambient sound → review. Cancel ≥24h ahead for an automatic refund. Add to calendar (.ics).

**Therapists:** sign up → complete profile, credentials and where they practise (city, area, PIN code, clinic address; online, in person or both) → admin verifies → open availability with a day/time picker → see upcoming sessions and earnings → join sessions, mark them complete. Changing registration details sends the profile back to review.

**Admin:** revenue overview with a 30-day chart, therapist verification queue, all bookings, audit log, CSV ledger export (spreadsheet-injection safe). The prototype's client-side "founder PIN" is replaced by a real `admin` role.

**Light and dark themes:** a sun/moon switch in the nav, remembered per browser, following the device setting until someone picks one. The switch spreads with a circular reveal (View Transitions API, with a plain fallback). A tiny script in `<head>` sets the theme before first paint, so there is no flash.

**Animations:** shader-displaced 3D orb that reacts to pointer, scroll and the mood selector, drifting light motes, word-by-word headline reveals, scroll-linked "how it works" chapters, 3D tilt cards with moving highlights, magnetic buttons, shared-layout pills, page transitions, animated counters/bars, confetti-style booking confirmation, breathing orb. All respect `prefers-reduced-motion`; WebGL pauses when off-screen.

## Run it locally

Requirements: Node 22+, PostgreSQL 14+.

```bash
cp .env.example .env              # then set JWT_SECRET (openssl rand -hex 32)
createdb orbmind                  # or point DATABASE_URL at any Postgres
npm install
npm run db:seed                   # migrations + fictional demo data
npm run dev                       # API on :4000, web on http://localhost:5173
```

Demo accounts (password `orbmind-demo-123`): `client.demo@orbmind.local`, `admin.demo@orbmind.local`, and twelve fictional therapists across Delhi, Gurugram, Mumbai, Pune, Bengaluru, Chennai, Hyderabad, Kolkata and Kochi (`arundhati.demo@…`, `ishita.demo@…`, `vikram.demo@…`, …).

With `PAYMENTS_MODE=mock` (the default) checkout is simulated and clearly labelled "Test mode". The seeded therapist profiles are fictional demo data — remove them before launch.

### Tests

```bash
createdb orbmind_test
npm test        # 22 integration tests against a real Postgres
```

They cover auth and session revocation, CSRF origin checks, directory filtering, the 90/10 split, slot holds, concurrent double-booking (6 parallel requests → exactly 1 wins), hold expiry and late-payment refunds, the cancellation window, webhook signatures and idempotency, therapist slot management, session-room access windows, private notes isolation, CSV injection, and location search (place resolution, radius filter, distance sort, in-person vs online bookings, clinic-address privacy).

## Going live

1. **Database:** any managed Postgres (Supabase, Neon, RDS…). Migrations run automatically on boot.
2. **Secrets:** set `NODE_ENV=production`, a strong `JWT_SECRET`, `WEB_ORIGIN=https://your-domain`, and `ADMIN_EMAIL` / `ADMIN_PASSWORD` to create the first admin.
3. **Razorpay:** set `PAYMENTS_MODE=razorpay` with `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`. In the dashboard add a webhook to `https://your-domain/api/payments/webhook` for `payment.captured`, `payment.failed`, `refund.processed`. Enable **Route** and onboard therapists as linked accounts; they paste their `acc_…` ID into their profile. Their 90% share is transferred automatically and held until 24h after the session.
4. **TURN server:** add one to `ICE_SERVERS` (e.g. coturn, Twilio, Cloudflare) so calls connect behind strict corporate/mobile NATs.
5. **Deploy:** `docker compose up --build` runs Postgres + the app (API, websockets and SPA on one port). Or build the `Dockerfile` and run it on Render, Fly.io, Railway, ECS, etc. Put it behind HTTPS — camera access and secure cookies require it.
6. **Location coverage:** places are resolved offline from `server/src/lib/places.ts` (about 40 cities, 70 well-known areas and their PIN codes, plus 3-digit PIN prefixes for each city), so no one's search leaves your server. To cover every PIN code in India, load the India Post PIN directory into a table or call a geocoder (Google Maps Platform, Mappls/MapmyIndia) from `geocode()` in `server/src/routes/therapists.ts`, keeping the table as the fast path. Public results expose only area-level coordinates (about 1 km); a clinic's street address is shown only when the therapist offers in-person sessions.
7. **Before launch:** have a lawyer review `/legal/privacy` and `/legal/terms` (templates), set up a real privacy contact address, and add transactional email (booking confirmations/reminders) via a provider such as Resend or SES.

## Project layout

```
server/src
  app.ts, index.ts           Express app, HTTP + Socket.IO server, hold sweeper
  config.ts                  validated env (refuses mock payments in production)
  db/migrations/*.sql        schema (money in integer paise, timestamptz everywhere)
  routes/                    auth, therapists, bookings, payments, therapist, sessions, admin, meta
  lib/payments.ts            order creation, idempotent capture, refunds, hold expiry
  realtime/signaling.ts      authorised 2-person WebRTC rooms
web/src
  pages/                     Landing, Therapists, TherapistProfile, Auth, Checkout, Session, dashboard/*
  three/OrbScene.tsx         GLSL noise orb + particles
  lib/useCall.ts             WebRTC perfect-negotiation hook
```

## Security notes

- Passwords: bcrypt (cost 12). Sessions: signed JWT in an httpOnly, SameSite=Lax cookie; "sign out everywhere" bumps a per-user token version.
- Every price and split is computed server-side from the database; the client never sends amounts.
- Slot booking uses row locks plus a partial unique index, so a slot can never be double-booked.
- Razorpay checkout and webhook signatures are verified with constant-time comparison; webhooks are de-duplicated by event id.
- Helmet CSP, CORS locked to `WEB_ORIGIN`, Origin check on state-changing requests, rate-limited auth, request logs with cookies redacted.
- Users can only see their own bookings, notes and session rooms (non-participants get 404, not 403).
