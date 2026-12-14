import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app, makeAdmin, pool, resetDb, signup, verifiedTherapist } from './helpers.js';
import { splitAmount } from '../src/lib/money.js';
import { verifyCheckoutSignature } from '../src/lib/razorpay.js';
import { checkSessionAccess } from '../src/lib/sessionAccess.js';
import { resolvePlace } from '../src/lib/places.js';

beforeEach(resetDb);
afterAll(() => pool.end());

describe('money', () => {
  it('splits 90/10 and always sums to the gross amount', () => {
    expect(splitAmount(180000, 1000)).toEqual({ platformFeePaise: 18000, therapistPayoutPaise: 162000 });
    for (const gross of [1, 99, 100001, 333333]) {
      const s = splitAmount(gross, 1000);
      expect(s.platformFeePaise + s.therapistPayoutPaise).toBe(gross);
    }
  });
});

describe('auth', () => {
  it('signs up, reads /me and signs in again', async () => {
    const { agent, email } = await signup('client', 'Asha');
    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.user).toMatchObject({ email, fullName: 'Asha', role: 'client' });
    expect(me.body.user).not.toHaveProperty('password_hash');

    await request(app).post('/api/auth/signin').send({ email, password: 'wrong-password' }).expect(401);
    await request(app).post('/api/auth/signin').send({ email: email.toUpperCase(), password: 'correct-horse-battery' }).expect(200);
  });

  it('rejects duplicate emails, weak passwords and self-assigned admin role', async () => {
    const { email } = await signup();
    await request(app).post('/api/auth/signup').send({ email, password: 'correct-horse-battery', fullName: 'X Y' }).expect(409);
    await request(app).post('/api/auth/signup').send({ email: 'new@test.local', password: 'short', fullName: 'X Y' }).expect(400);
    await request(app)
      .post('/api/auth/signup')
      .send({ email: 'evil@test.local', password: 'correct-horse-battery', fullName: 'Evil', role: 'admin' })
      .expect(400);
  });

  it('signout-all revokes existing sessions', async () => {
    const email = 'revoke@test.local';
    const res = await request(app).post('/api/auth/signup').send({ email, password: 'correct-horse-battery', fullName: 'R V' });
    const cookie = String(res.headers['set-cookie'][0]).split(';')[0];
    expect((await request(app).get('/api/auth/me').set('Cookie', cookie)).body.user.email).toBe(email);
    await request(app).post('/api/auth/signout-all').set('Cookie', cookie).expect(200);
    expect((await request(app).get('/api/auth/me').set('Cookie', cookie)).body.user).toBeNull();
  });

  it('blocks cross-site state-changing requests', async () => {
    await request(app)
      .post('/api/auth/signin')
      .set('Origin', 'https://evil.example')
      .send({ email: 'a@b.co', password: 'x' })
      .expect(403);
  });
});

describe('directory', () => {
  it('lists only verified therapists and supports filters', async () => {
    await verifiedTherapist();
    await signup('therapist', 'Pending Person'); // pending, must stay hidden
    const res = await request(app).get('/api/therapists').expect(200);
    expect(res.body.therapists).toHaveLength(1);
    expect(res.body.therapists[0].nextAvailableAt).toBeTruthy();
    expect((await request(app).get('/api/therapists?focus=Anxiety').expect(200)).body.therapists).toHaveLength(1);
    expect((await request(app).get('/api/therapists?language=Tamil').expect(200)).body.therapists).toHaveLength(0);
    expect((await request(app).get('/api/therapists?q=%25').expect(200)).body.therapists).toHaveLength(0);
  });

  it('admin verification makes a therapist visible', async () => {
    const t = await signup('therapist', 'New Therapist');
    const admin = await makeAdmin();
    const list = await admin.get('/api/admin/therapists?status=pending').expect(200);
    const id = list.body.therapists[0].id;
    await admin.post(`/api/admin/therapists/${id}/verification`).send({ status: 'verified' }).expect(200);
    expect((await request(app).get('/api/therapists').expect(200)).body.therapists).toHaveLength(1);
    await t.agent.get('/api/admin/overview').expect(403);
  });
});

describe('booking & payments (mock gateway)', () => {
  it('holds the slot, computes the split server-side and confirms on payment', async () => {
    const t = await verifiedTherapist({ feePaise: 200000 });
    const c = await signup('client');
    const created = await c.agent.post('/api/bookings').send({ slotId: t.slots[0], note: 'hi' }).expect(201);
    expect(created.body.booking).toMatchObject({
      status: 'pending_payment',
      amountPaise: 200000,
      therapistPayoutPaise: 180000,
      platformFeePaise: 20000
    });
    expect(created.body.checkout.provider).toBe('mock');

    // A second client cannot take a held slot.
    const other = await signup('client');
    await other.agent.post('/api/bookings').send({ slotId: t.slots[0] }).expect(409);
    // ...and cannot see someone else's booking.
    await other.agent.get(`/api/bookings/${created.body.booking.id}`).expect(404);

    const paid = await c.agent.post('/api/payments/mock/complete').send({ bookingId: created.body.booking.id }).expect(200);
    expect(paid.body.booking.status).toBe('confirmed');
    // Idempotent
    await c.agent.post('/api/payments/mock/complete').send({ bookingId: created.body.booking.id }).expect(200);

    const slot = await pool.query('select status from availability_slots where id = $1', [t.slots[0]]);
    expect(slot.rows[0].status).toBe('booked');
    const mine = await t.agent.get('/api/bookings').expect(200);
    expect(mine.body.bookings).toHaveLength(1);
  });

  it('lets exactly one of many simultaneous requests win a slot', async () => {
    const t = await verifiedTherapist();
    const clients = await Promise.all(Array.from({ length: 6 }, () => signup('client')));
    const results = await Promise.all(clients.map((c) => c.agent.post('/api/bookings').send({ slotId: t.slots[0] })));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(5);
  });

  it('releases an expired hold so someone else can book', async () => {
    const t = await verifiedTherapist();
    const a = await signup('client');
    const b = await signup('client');
    const first = await a.agent.post('/api/bookings').send({ slotId: t.slots[0] }).expect(201);
    await pool.query(`update availability_slots set held_until = now() - interval '1 minute' where id = $1`, [t.slots[0]]);
    await b.agent.post('/api/bookings').send({ slotId: t.slots[0] }).expect(201);
    const old = await pool.query('select status from bookings where id = $1', [first.body.booking.id]);
    expect(old.rows[0].status).toBe('expired');
    // A late payment for the expired booking is refunded rather than double-booking the slot.
    const late = await a.agent.post('/api/payments/mock/complete').send({ bookingId: first.body.booking.id }).expect(200);
    expect(late.body.outcome).toBe('refund_needed');
    expect(late.body.booking.status).toBe('cancelled');
  });

  it('therapists cannot book, and slots too soon are refused', async () => {
    const t = await verifiedTherapist({ hoursAhead: [0.5] });
    await t.agent.post('/api/bookings').send({ slotId: t.slots[0] }).expect(403);
    const c = await signup('client');
    await c.agent.post('/api/bookings').send({ slotId: t.slots[0] }).expect(409);
  });

  it('enforces the cancellation window and refunds eligible cancellations', async () => {
    const t = await verifiedTherapist({ hoursAhead: [5, 72] });
    const c = await signup('client');
    const soon = await c.agent.post('/api/bookings').send({ slotId: t.slots[0] }).expect(201);
    await c.agent.post('/api/payments/mock/complete').send({ bookingId: soon.body.booking.id }).expect(200);
    await c.agent.post(`/api/bookings/${soon.body.booking.id}/cancel`).send({}).expect(409);
    // Therapist may always cancel; client is refunded.
    const byTherapist = await t.agent.post(`/api/bookings/${soon.body.booking.id}/cancel`).send({}).expect(200);
    expect(byTherapist.body.refunded).toBe(true);

    const later = await c.agent.post('/api/bookings').send({ slotId: t.slots[1] }).expect(201);
    await c.agent.post('/api/payments/mock/complete').send({ bookingId: later.body.booking.id }).expect(200);
    const res = await c.agent.post(`/api/bookings/${later.body.booking.id}/cancel`).send({}).expect(200);
    expect(res.body.booking.status).toBe('cancelled');
    expect(res.body.booking.payment.status).toBe('refunded');
    // The slot reopens
    const slot = await pool.query('select status from availability_slots where id = $1', [t.slots[1]]);
    expect(slot.rows[0].status).toBe('open');
  });
});

describe('razorpay signatures & webhook', () => {
  it('verifies checkout signatures', () => {
    const sig = crypto.createHmac('sha256', 'secret').update('order_1|pay_1').digest('hex');
    expect(verifyCheckoutSignature('order_1', 'pay_1', sig, 'secret')).toBe(true);
    expect(verifyCheckoutSignature('order_1', 'pay_2', sig, 'secret')).toBe(false);
  });

  it('rejects unsigned webhooks and processes signed ones exactly once', async () => {
    const t = await verifiedTherapist();
    const c = await signup('client');
    const created = await c.agent.post('/api/bookings').send({ slotId: t.slots[0] }).expect(201);
    const body = JSON.stringify({
      event: 'payment.captured',
      created_at: 1,
      payload: { payment: { entity: { id: 'pay_hook_1', order_id: created.body.checkout.orderId } } }
    });
    await request(app).post('/api/payments/webhook').set('Content-Type', 'application/json').send(body).expect(401);
    await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', 'deadbeef')
      .send(body)
      .expect(401);

    const sig = crypto.createHmac('sha256', 'whsec_test').update(body).digest('hex');
    const send = () =>
      request(app)
        .post('/api/payments/webhook')
        .set('Content-Type', 'application/json')
        .set('X-Razorpay-Signature', sig)
        .set('X-Razorpay-Event-Id', 'evt_1')
        .send(body);
    expect((await send().expect(200)).body.duplicate).toBeUndefined();
    expect((await send().expect(200)).body.duplicate).toBe(true);
    const b = await c.agent.get(`/api/bookings/${created.body.booking.id}`).expect(200);
    expect(b.body.booking.status).toBe('confirmed');
  });
});

describe('therapist practice management', () => {
  it('creates slots, skips overlaps and only deletes open slots', async () => {
    const t = await verifiedTherapist({ hoursAhead: [] });
    const start = new Date(Date.now() + 48 * 3600 * 1000);
    start.setUTCMinutes(0, 0, 0);
    const overlapping = new Date(start.getTime() + 20 * 60 * 1000);
    const res = await t.agent
      .post('/api/therapist/slots')
      .send({ startsAt: [start.toISOString(), overlapping.toISOString()] })
      .expect(201);
    expect(res.body).toEqual({ created: 1, skipped: 1 });
    await t.agent.post('/api/therapist/slots').send({ startsAt: [new Date(Date.now() - 1000).toISOString()] }).expect(400);
    const slots = await t.agent.get('/api/therapist/slots').expect(200);
    await t.agent.delete(`/api/therapist/slots/${slots.body.slots[0].id}`).expect(200);
  });

  it('sends a verified profile back to review when credentials change', async () => {
    const t = await verifiedTherapist();
    const { body } = await t.agent.get('/api/therapist/profile').expect(200);
    const p = body.profile;
    const payload = {
      displayName: p.displayName, title: p.title, bio: 'Updated bio', focusAreas: p.focusAreas, languages: p.languages,
      approaches: [], experienceYears: 5, feePaise: 150000, sessionMinutes: 50, licenseBody: 'RCI',
      licenseNumber: 'A-1', photoUrl: '', razorpayAccountId: ''
    };
    const res = await t.agent.put('/api/therapist/profile').send(payload).expect(200);
    expect(res.body.profile.verificationStatus).toBe('pending');
    await t.agent.put('/api/therapist/profile').send({ ...payload, photoUrl: 'javascript:alert(1)' }).expect(400);
  });
});

describe('session room access', () => {
  it('only lets participants in, and only inside the session window', async () => {
    const t = await verifiedTherapist({ hoursAhead: [3] });
    const c = await signup('client');
    const created = await c.agent.post('/api/bookings').send({ slotId: t.slots[0] }).expect(201);
    const id = created.body.booking.id;
    expect((await checkSessionAccess(c.user.id, id)).reason).toBe('not_confirmed');
    await c.agent.post('/api/payments/mock/complete').send({ bookingId: id }).expect(200);
    const start = new Date(Date.now() + 3 * 3600 * 1000);
    expect((await checkSessionAccess(c.user.id, id)).reason).toBe('too_early');
    expect((await checkSessionAccess(c.user.id, id, new Date(start.getTime() + 60_000))).allowed).toBe(true);
    expect((await checkSessionAccess(t.user.id, id, new Date(start.getTime() + 60_000))).role).toBe('therapist');
    const stranger = await signup('client');
    expect((await checkSessionAccess(stranger.user.id, id)).reason).toBe('not_participant');
    await stranger.agent.get(`/api/sessions/${id}`).expect(404);

    await c.agent.put(`/api/sessions/${id}/notes`).send({ body: 'my private note' }).expect(200);
    const mine = await c.agent.get(`/api/sessions/${id}`).expect(200);
    expect(mine.body.notes.body).toBe('my private note');
    const theirs = await t.agent.get(`/api/sessions/${id}`).expect(200);
    expect(theirs.body.notes.body).toBe('');
  });
});

describe('admin ledger', () => {
  it('exports CSV with formula injection neutralised', async () => {
    const t = await verifiedTherapist();
    const c = await signup('client', '=HYPERLINK("http://evil")');
    const created = await c.agent.post('/api/bookings').send({ slotId: t.slots[0] }).expect(201);
    await c.agent.post('/api/payments/mock/complete').send({ bookingId: created.body.booking.id }).expect(200);
    const admin = await makeAdmin();
    const csv = await admin.get('/api/admin/ledger.csv').expect(200);
    expect(csv.text).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(csv.text).toContain('"1800.00","1620.00","180.00"');
    const overview = await admin.get('/api/admin/overview').expect(200);
    expect(overview.body).toMatchObject({ grossPaise: 180000, platformFeePaise: 18000, therapistPayoutPaise: 162000 });
  });
});

describe('find therapists near you', () => {
  async function placed(place: string, modes: string[]) {
    const t = await verifiedTherapist();
    const p = resolvePlace(place)!;
    await pool.query(
      `update therapist_profiles set city = $2, latitude = $3, longitude = $4, session_modes = $5, clinic_address = 'Somewhere 1'
       where id = $1`,
      [t.profile.id, p.city, p.lat, p.lng, modes]
    );
    return t;
  }

  it('resolves areas, aliases and PIN codes offline', () => {
    expect(resolvePlace('Indiranagar')?.city).toBe('Bengaluru');
    expect(resolvePlace('bangalore')?.label).toBe('Bengaluru');
    expect(resolvePlace('Bandra West, Mumbai')?.precision).toBe('locality');
    expect(resolvePlace('110016')?.label).toContain('Hauz Khas');
    expect(resolvePlace('110099')?.precision).toBe('pin-area');
    expect(resolvePlace('Atlantis')).toBeNull();
  });

  it('filters by radius, sorts by distance and reports the origin', async () => {
    const kora = await placed('Koramangala, Bengaluru', ['online', 'in_person']);
    const indira = await placed('Indiranagar, Bengaluru', ['online']);
    const delhi = await placed('Hauz Khas, Delhi', ['online', 'in_person']);
    const near = await request(app).get('/api/therapists?near=HSR%20Layout&radiusKm=25').expect(200);
    expect(near.body.origin.label).toBe('HSR Layout, Bengaluru');
    expect(near.body.therapists.map((t: any) => t.id)).toEqual([kora.profile.id, indira.profile.id]);
    expect(near.body.therapists[0].distanceKm).toBeGreaterThan(0);
    expect(near.body.therapists[0].distanceKm).toBeLessThan(near.body.therapists[1].distanceKm);
    expect(near.body.therapists[0].clinicAddress).toBe('Somewhere 1');
    expect(near.body.therapists[1].clinicAddress).toBeNull(); // online-only: address stays private

    const inPerson = await request(app).get('/api/therapists?near=560102&radiusKm=25&mode=in_person').expect(200);
    expect(inPerson.body.therapists.map((t: any) => t.id)).toEqual([kora.profile.id]);

    const device = await request(app).get('/api/therapists?lat=28.55&lng=77.2&radiusKm=10').expect(200);
    expect(device.body.therapists.map((t: any) => t.id)).toEqual([delhi.profile.id]);

    const anywhere = await request(app).get('/api/therapists?near=Delhi').expect(200);
    expect(anywhere.body.therapists[0].id).toBe(delhi.profile.id);
    expect(anywhere.body.therapists).toHaveLength(3);

    const unknown = await request(app).get('/api/therapists?near=Atlantis').expect(404);
    expect(unknown.body.error.code).toBe('place_not_found');
  });

  it('books in person only where offered, and keeps in-person sessions out of the video room', async () => {
    const onlineOnly = await placed('Powai, Mumbai', ['online']);
    const both = await placed('Bandra West, Mumbai', ['online', 'in_person']);
    const c = await signup('client');
    await c.agent.post('/api/bookings').send({ slotId: onlineOnly.slots[0], sessionMode: 'in_person' }).expect(400);
    const res = await c.agent.post('/api/bookings').send({ slotId: both.slots[0], sessionMode: 'in_person' }).expect(201);
    expect(res.body.booking.sessionMode).toBe('in_person');
    expect(res.body.booking.clinicAddress).toBe('Somewhere 1, Mumbai');
    await c.agent.post('/api/payments/mock/complete').send({ bookingId: res.body.booking.id }).expect(200);
    expect((await checkSessionAccess(c.user.id, res.body.booking.id)).reason).toBe('in_person');
  });

  it('places a therapist practice on the map and requires an address for in-person sessions', async () => {
    const t = await verifiedTherapist();
    const { body } = await t.agent.get('/api/therapist/profile').expect(200);
    const p = body.profile;
    const base = {
      displayName: p.displayName, title: p.title, bio: p.bio, focusAreas: p.focusAreas, languages: p.languages,
      approaches: [], experienceYears: 5, feePaise: 150000, sessionMinutes: 50, licenseBody: p.licenseBody,
      licenseNumber: p.licenseNumber, photoUrl: '', razorpayAccountId: ''
    };
    await t.agent.put('/api/therapist/profile').send({ ...base, city: 'Pune', locality: 'Baner', sessionModes: ['in_person'] }).expect(400);
    await t.agent
      .put('/api/therapist/profile')
      .send({ ...base, city: 'Pune', locality: 'Nowhereville', pincode: '', clinicAddress: 'Flat 2', sessionModes: ['in_person'] })
      .expect(200); // falls back to the city centre
    const ok = await t.agent
      .put('/api/therapist/profile')
      .send({ ...base, city: 'Pune', locality: 'Baner', pincode: '411045', clinicAddress: 'Baner Road 1', sessionModes: ['online', 'in_person'] })
      .expect(200);
    expect(ok.body.profile.hasCoordinates).toBe(true);
    expect(ok.body.profile.sessionModes).toEqual(['online', 'in_person']);
    const found = await request(app).get('/api/therapists?near=Aundh&radiusKm=10').expect(200);
    expect(found.body.therapists.map((x: any) => x.id)).toContain(p.id);
    await t.agent.put('/api/therapist/profile').send({ ...base, pincode: '12345' }).expect(400);
  });
});
