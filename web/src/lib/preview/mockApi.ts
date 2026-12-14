/**
 * In-browser stand-in for the API, used only by the preview build (VITE_PREVIEW=1).
 * Mirrors the server's routes and rules closely enough to click through every flow.
 */
import { ApiError } from '../api';
import { practiceAddress } from '../format';
import { distanceKm, placeSuggestions, resolvePlace } from '../../../../server/src/lib/places';

type Row = Record<string, any>;
const KEY = 'aetheria-preview-v2';
const COMMISSION = 1000;
const now = () => Date.now();
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + now().toString(36));
const ref = () => 'AE-' + Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

const THERAPISTS = [
  ['Dr. Arundhati Sen', 'Clinical Psychologist · Somatic therapy', ['Burnout & Overwhelm', 'Anxiety & Overthinking'], ['English', 'Hindi', 'Bengali'], ['Somatic Experiencing', 'CBT', 'Polyvagal-informed'], 14, 1800, 'I work with people whose bodies are keeping score of years of overwork. Together we slow the nervous system down first, then make room for the harder conversations about pace, boundaries and what rest actually looks like for you.', ['Salt Lake, Kolkata', '700064', '2nd floor, CF-118, Sector I, Salt Lake', ['online', 'in_person']]],
  ['Dr. Kabir Mehta', 'Psychiatrist & Psychotherapist', ['Anxiety & Overthinking', 'Sleep & Rumination'], ['English', 'Hindi', 'Punjabi'], ['EMDR', 'CBT-I', 'Psychodynamic'], 16, 2200, 'Racing thoughts at 2am, panic that arrives out of nowhere, a mind that will not switch off. I combine an understanding of the biology with practical, evidence-based therapy so you leave each session with something you can use.', ['Hauz Khas, Delhi', '110016', 'B-14, Hauz Khas Enclave', ['online', 'in_person']]],
  ['Meera Krishnan', 'Relational & Attachment Therapist', ['Relationship Clarity', 'Personal Growth'], ['English', 'Tamil', 'Hindi'], ['Internal Family Systems', 'Gottman Method', 'Emotionally Focused'], 9, 1600, 'Most of what hurts us happens between people, and most of what heals us does too. I help individuals and couples understand their patterns, say the difficult thing kindly, and build relationships that feel safe.', ['Adyar, Chennai', '600020', '12 Gandhi Nagar 1st Main Road, Adyar', ['online', 'in_person']]],
  ['Dr. Rohan Deshmukh', 'Existential & Career Therapist', ['Career Crossroads', 'Burnout & Overwhelm'], ['English', 'Hindi', 'Marathi'], ['Existential', 'ACT', 'Narrative'], 12, 2000, 'For founders, engineers and creatives at a crossroads: the job that looks right on paper but feels wrong, the next step that will not come into focus. We work on purpose, not just productivity.', ['Koregaon Park, Pune', '411001', 'Lane 6, North Main Road, Koregaon Park', ['online', 'in_person']]],
  ['Ananya Chatterjee', 'Mindfulness-based Psychotherapist', ['Personal Growth', 'Anxiety & Overthinking'], ['English', 'Hindi', 'Bengali'], ['ACT', 'Mindfulness-Based CBT', 'Compassion-Focused'], 10, 1500, 'Steadiness is a skill, not a personality trait. I teach practical tools from acceptance and commitment therapy and contemplative practice so you can meet difficult feelings without being run by them.', ['Indiranagar, Bengaluru', '560038', '100 Feet Road, HAL 2nd Stage, Indiranagar', ['online', 'in_person']]],
  ['Farhan Qureshi', 'Counselling Psychologist · Grief & Transitions', ['Grief & Loss', 'Relationship Clarity'], ['English', 'Hindi', 'Urdu'], ['Grief Counselling', 'Person-Centred', 'Narrative'], 8, 1400, 'Loss rearranges everything: a death, a breakup, a move, a version of yourself you have outgrown. I offer a calm, unhurried space to grieve honestly and find your footing again.', ['Banjara Hills, Hyderabad', '500034', '', ['online']]],
  ['Ishita Kapoor', 'Counselling Psychologist · Young adults', ['Anxiety & Overthinking', 'Relationship Clarity'], ['English', 'Hindi'], ['CBT', 'Schema Therapy', 'Person-Centred'], 7, 2500, 'Your twenties and thirties can feel like everyone else got the manual. I work with young adults on anxiety, self-worth and relationships, in a room that feels more like a conversation than a clinic.', ['Bandra West, Mumbai', '400050', '3rd floor, Hill Road, Bandra West', ['online', 'in_person']]],
  ['Vikram Rao', "Psychotherapist · Men's mental health", ['Burnout & Overwhelm', 'Career Crossroads'], ['English', 'Kannada', 'Telugu'], ['ACT', 'Solution-Focused', 'Psychodynamic'], 11, 1900, 'Many of the men I see were taught to fix things, not feel them. We make space for both: practical tools for stress and work, and room for the things that are harder to say out loud.', ['Koramangala, Bengaluru', '560034', '5th Block, 80 Feet Road, Koramangala', ['online', 'in_person']]],
  ['Sana Sheikh', 'Trauma-informed Therapist', ['Grief & Loss', 'Anxiety & Overthinking'], ['English', 'Hindi', 'Urdu', 'Marathi'], ['EMDR', 'Somatic Experiencing', 'Narrative'], 9, 1700, 'Trauma is not what happened to you, it is what keeps happening inside you afterwards. I go at your pace, with your nervous system leading, and never push you into a story before you are ready.', ['Powai, Mumbai', '400076', '', ['online']]],
  ['Dr. Aditya Nair', 'Clinical Psychologist · Sleep & mood', ['Sleep & Rumination', 'Personal Growth'], ['English', 'Malayalam', 'Tamil'], ['CBT-I', 'Behavioural Activation', 'Mindfulness-Based CBT'], 13, 1600, 'When sleep goes, everything gets harder. I use structured, evidence-based programmes for insomnia and low mood, and we track what is actually changing week by week.', ['Kakkanad, Kochi', '682030', 'Infopark Road, Kakkanad', ['online', 'in_person']]],
  ['Priya Malhotra', 'Couples & Family Therapist', ['Relationship Clarity', 'Grief & Loss'], ['English', 'Hindi', 'Punjabi'], ['Gottman Method', 'Emotionally Focused', 'Family Systems'], 15, 3000, 'Couples and families come to me when the same argument keeps happening in different clothes. We slow it down, find what each person is really asking for, and practise new ways to respond.', ['DLF Phase 1, Gurugram', '122002', 'C-Block Market, DLF Phase 1', ['in_person']]],
  ['Tanvi Joshi', 'Counselling Psychologist · Students & early careers', ['Career Crossroads', 'Anxiety & Overthinking'], ['English', 'Hindi', 'Gujarati'], ['CBT', 'ACT', 'Career Counselling'], 6, 1200, 'Exams, first jobs, family expectations, comparing yourself to everyone online. I help students and early-career professionals make decisions from steadiness instead of panic.', ['Lajpat Nagar, Delhi', '110024', 'Ring Road, Lajpat Nagar IV', ['online', 'in_person']]]
] as const;

function seed() {
  const db: Row = { users: [], therapists: [], slots: [], bookings: [], notes: {}, reviews: [], audit: [], session: null };
  const user = (email: string, fullName: string, role: string, extra: Row = {}) => {
    const u = { id: uid(), email, fullName, role, wellnessGoal: null, password: 'aetheria-demo-123', ...extra };
    db.users.push(u);
    return u;
  };
  const client = user('client.demo@aetheria.local', 'Aarav Demo', 'client', { wellnessGoal: 'Sleep better and worry less' });
  user('admin.demo@aetheria.local', 'Demo Admin', 'admin');
  THERAPISTS.forEach(([name, title, focus, langs, appr, years, fee, bio, [place, pin, address, modes]], i) => {
    const at = resolvePlace(pin)!;
    const email = name.toLowerCase().replace(/^dr\.\s*/, '').split(' ')[0] + '.demo@aetheria.local';
    const u = user(email, name, 'therapist');
    const t = {
      id: uid(), userId: u.id, slug: name.toLowerCase().replace(/^dr\.\s*/, '').replace(/[^a-z]+/g, '-'), displayName: name, title, bio,
      focusAreas: [...focus], languages: [...langs], approaches: [...appr], experienceYears: years, feePaise: fee * 100, sessionMinutes: 50,
      licenseBody: 'Demo profile', licenseNumber: `DEMO-${String(i + 1).padStart(4, '0')}`, photoUrl: null, razorpayAccountId: null,
      verificationStatus: 'verified', verificationNote: null, createdAt: new Date().toISOString(),
      city: at.city, locality: place.split(',')[0], pincode: pin, clinicAddress: address || null, latitude: at.lat, longitude: at.lng, sessionModes: [...modes]
    };
    db.therapists.push(t);
    const day0 = new Date();
    day0.setHours(0, 0, 0, 0);
    for (let d = 0; d < 14; d++)
      [10, 12, 16, 18, 20].forEach((h, k) => {
        if ((d + k + i) % 3 === 0) return;
        const s = new Date(day0);
        s.setDate(s.getDate() + d);
        s.setHours(h);
        if (s.getTime() > now() + 2 * 3600e3) db.slots.push({ id: uid(), therapistId: t.id, startsAt: s.toISOString(), endsAt: new Date(s.getTime() + 50 * 60e3).toISOString(), status: 'open', heldUntil: null });
      });
  });
  // A therapist waiting for verification, for the admin queue.
  const pu = user('nisha.demo@aetheria.local', 'Nisha Varma', 'therapist');
  db.therapists.push({
    id: uid(), userId: pu.id, slug: 'nisha-varma', displayName: 'Nisha Varma', title: 'Counselling Psychologist', bio: 'Trauma-informed counselling for young adults.',
    focusAreas: ['Anxiety & Overthinking'], languages: ['English', 'Hindi'], approaches: ['CBT', 'Trauma-informed'], experienceYears: 6, feePaise: 120000, sessionMinutes: 50,
    licenseBody: 'Rehabilitation Council of India', licenseNumber: 'DEMO-PENDING', photoUrl: null, razorpayAccountId: null, verificationStatus: 'pending', verificationNote: null, createdAt: new Date().toISOString(),
    city: 'Jaipur', locality: 'C-Scheme', pincode: '302001', clinicAddress: null, latitude: 26.911, longitude: 75.798, sessionModes: ['online']
  });
  // Some history so dashboards and charts have something to show.
  db.therapists.slice(0, 5).forEach((t: Row, i: number) => {
    for (let k = 0; k < 3; k++) {
      const start = new Date(now() - (2 + i * 4 + k * 5) * 86400e3);
      start.setHours(18, 0, 0, 0);
      const slot = { id: uid(), therapistId: t.id, startsAt: start.toISOString(), endsAt: new Date(start.getTime() + 50 * 60e3).toISOString(), status: 'booked', heldUntil: null };
      db.slots.push(slot);
      const b = mkBooking(client, t, slot, 'completed');
      b.createdAt = new Date(start.getTime() - 3 * 86400e3).toISOString();
      db.bookings.push(b);
      if (k === 0) db.reviews.push({ bookingId: b.id, therapistId: t.id, rating: 5 - (i % 2), comment: ['I felt properly heard for the first time in a long while.', 'Practical, kind and very clear. I left with tools I actually use.', 'Calm and unhurried. Exactly what I needed.'][i % 3], author: 'Aarav', createdAt: start.toISOString() });
    }
  });
  return db;
}

function mkBooking(client: Row, t: Row, slot: Row, status: string): Row {
  const fee = Math.round((t.feePaise * COMMISSION) / 10000);
  return {
    id: uid(), reference: ref(), status, clientId: client.id, therapistId: t.id, slotId: slot.id, startsAt: slot.startsAt, endsAt: slot.endsAt,
    note: null, amountPaise: t.feePaise, therapistPayoutPaise: t.feePaise - fee, platformFeePaise: fee, commissionBps: COMMISSION,
    sessionMode: 'online', createdAt: new Date().toISOString(), cancelledAt: null, cancelReason: null, paymentStatus: status === 'pending_payment' ? 'created' : 'captured', heldUntil: null
  };
}

let db: Row = (() => {
  try {
    const s = localStorage.getItem(KEY);
    if (s) return JSON.parse(s);
  } catch {}
  return seed();
})();
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {}
};
export function resetPreview() {
  db = seed();
  save();
}

const fail = (status: number, message: string) => {
  throw new ApiError(status, message, 'error');
};
const me = () => db.users.find((u: Row) => u.id === db.session) ?? null;
const need = (...roles: string[]) => {
  const u = me();
  if (!u) fail(401, 'Please sign in to continue.');
  if (roles.length && !roles.includes(u.role)) fail(403, 'You do not have access to this.');
  return u as Row;
};
const pubUser = (u: Row) => ({ id: u.id, email: u.email, fullName: u.fullName, role: u.role, wellnessGoal: u.wellnessGoal });
const slotOpen = (s: Row) => s.status === 'open' || (s.status === 'held' && new Date(s.heldUntil).getTime() < now());
const stats = (t: Row) => {
  const r = db.reviews.filter((x: Row) => x.therapistId === t.id);
  const next = db.slots
    .filter((s: Row) => s.therapistId === t.id && slotOpen(s) && new Date(s.startsAt).getTime() > now() + 3600e3)
    .sort((a: Row, b: Row) => a.startsAt.localeCompare(b.startsAt))[0];
  return {
    ...t, verified: t.verificationStatus === 'verified',
    rating: r.length ? r.reduce((a: number, x: Row) => a + x.rating, 0) / r.length : null, reviewCount: r.length,
    sessionsCompleted: db.bookings.filter((b: Row) => b.therapistId === t.id && b.status === 'completed').length,
    nextAvailableAt: next?.startsAt ?? null,
    sessionModes: t.sessionModes ?? ['online'], city: t.city ?? null, locality: t.locality ?? null, pincode: t.pincode ?? null,
    clinicAddress: t.sessionModes?.includes('in_person') ? t.clinicAddress : null, hasCoordinates: t.latitude != null, distanceKm: null as number | null,
    coords: t.latitude != null ? { lat: Math.round(t.latitude * 100) / 100, lng: Math.round(t.longitude * 100) / 100 } : null
  };
};
const expire = () => {
  for (const b of db.bookings) {
    const s = db.slots.find((x: Row) => x.id === b.slotId);
    if (b.status === 'pending_payment' && s?.status === 'held' && new Date(s.heldUntil).getTime() < now()) {
      b.status = 'expired';
      s.status = 'open';
    }
  }
};
const outBooking = (b: Row) => {
  const t = db.therapists.find((x: Row) => x.id === b.therapistId);
  const c = db.users.find((x: Row) => x.id === b.clientId);
  const rv = db.reviews.find((x: Row) => x.bookingId === b.id);
  return {
    ...b, client: { id: c.id, fullName: c.fullName },
    therapist: { id: t.id, displayName: t.displayName, slug: t.slug, photoUrl: t.photoUrl, title: t.title },
    payment: { status: b.paymentStatus, provider: 'mock', paymentId: b.paymentStatus === 'created' ? null : 'pay_preview' },
    reviewed: !!rv, reviewRating: rv?.rating ?? null,
    clinicAddress: b.sessionMode === 'in_person' && t.clinicAddress ? practiceAddress(t) : null
  };
};
const loadBooking = (id: string) => {
  const u = need();
  const b = db.bookings.find((x: Row) => x.id === id);
  const t = b && db.therapists.find((x: Row) => x.id === b.therapistId);
  if (!b || (b.clientId !== u.id && t.userId !== u.id && u.role !== 'admin')) fail(404, 'Booking not found.');
  return { u, b, t, isClient: b.clientId === u.id, isTherapist: t.userId === u.id };
};
const myTherapist = () => {
  const u = need('therapist');
  return db.therapists.find((t: Row) => t.userId === u.id);
};
const checkout = (b: Row, u: Row) => ({ provider: 'mock', orderId: 'order_preview_' + b.reference, keyId: null, amountPaise: b.amountPaise, currency: 'INR', holdExpiresAt: b.heldUntil, prefill: { name: u.fullName, email: u.email } });
const audit = (action: string, entity: string, entityId: string) => db.audit.unshift({ id: db.audit.length + 1, action, entity, entityId, actor: me()?.fullName ?? 'system', createdAt: new Date().toISOString() });

type Handler = (p: Record<string, string>, body: Row, q: URLSearchParams) => unknown;
const PLACES = placeSuggestions();
const routes: [string, string, Handler][] = [
  ['GET', '/meta', () => {
    const v = db.therapists.filter((t: Row) => t.verificationStatus === 'verified');
    return { focusAreas: [...new Set(v.flatMap((t: Row) => t.focusAreas))].sort(), languages: [...new Set(v.flatMap((t: Row) => t.languages))].sort(), therapistCount: v.length, cities: Object.entries(v.reduce((m: Row, t: Row) => ((m[t.city] = (m[t.city] ?? 0) + 1), m), {})).map(([city, count]) => ({ city, count })).sort((a: Row, b: Row) => b.count - a.count || a.city.localeCompare(b.city)), places: PLACES, commissionBps: COMMISSION, paymentsMode: 'mock', cancellationWindowHours: 24, slotHoldMinutes: 10 };
  }],
  ['GET', '/auth/me', () => {
    const u = me();
    return { user: u ? pubUser(u) : null, therapistProfile: u?.role === 'therapist' ? stats(db.therapists.find((t: Row) => t.userId === u.id)) : null };
  }],
  ['POST', '/auth/signin', (_p, b) => {
    const u = db.users.find((x: Row) => x.email.toLowerCase() === String(b.email).toLowerCase());
    if (!u || u.password !== b.password) fail(401, 'That email and password do not match.');
    db.session = u.id;
    return { user: pubUser(u) };
  }],
  ['POST', '/auth/signup', (_p, b) => {
    if (!/^\S+@\S+\.\S+$/.test(b.email ?? '')) fail(400, 'Enter a valid email address.');
    if ((b.password ?? '').length < 10) fail(400, 'Use at least 10 characters for your password.');
    if ((b.fullName ?? '').trim().length < 2) fail(400, 'Tell us your name.');
    if (db.users.some((x: Row) => x.email.toLowerCase() === b.email.toLowerCase())) fail(409, 'An account with this email already exists. Try signing in.');
    const u = { id: uid(), email: b.email, fullName: b.fullName.trim(), role: b.role === 'therapist' ? 'therapist' : 'client', wellnessGoal: b.wellnessGoal ?? null, password: b.password };
    db.users.push(u);
    if (u.role === 'therapist')
      db.therapists.push({ id: uid(), userId: u.id, slug: u.fullName.toLowerCase().replace(/[^a-z]+/g, '-') + '-' + db.therapists.length, displayName: u.fullName, title: 'Psychotherapist', bio: '', focusAreas: [], languages: [], approaches: [], experienceYears: 0, feePaise: 150000, sessionMinutes: 50, licenseBody: '', licenseNumber: '', photoUrl: null, razorpayAccountId: null, verificationStatus: 'pending', verificationNote: null, createdAt: new Date().toISOString() });
    db.session = u.id;
    return { user: pubUser(u) };
  }],
  ['POST', '/auth/signout', () => ((db.session = null), { ok: true })],
  ['POST', '/auth/signout-all', () => ((db.session = null), { ok: true })],
  ['PATCH', '/auth/me', (_p, b) => {
    const u = need();
    if (b.fullName) u.fullName = b.fullName;
    if (b.wellnessGoal !== undefined) u.wellnessGoal = b.wellnessGoal;
    return { user: pubUser(u) };
  }],
  ['GET', '/therapists', (_p, _b, q) => {
    let list = db.therapists.filter((t: Row) => t.verificationStatus === 'verified').map(stats);
    const focus = q.get('focus'), lang = q.get('language'), s = q.get('q')?.toLowerCase(), max = Number(q.get('maxFeePaise') || 0);
    if (focus) list = list.filter((t: Row) => t.focusAreas.includes(focus));
    if (lang) list = list.filter((t: Row) => t.languages.includes(lang));
    if (max) list = list.filter((t: Row) => t.feePaise <= max);
    if (s) list = list.filter((t: Row) => [t.displayName, t.title, t.bio, ...t.focusAreas, ...t.approaches].join(' ').toLowerCase().includes(s));
    const mode = q.get('mode');
    if (mode) list = list.filter((t: Row) => t.sessionModes.includes(mode));
    const near = q.get('near'), lat = q.get('lat'), lng = q.get('lng'), radius = Number(q.get('radiusKm') || 0);
    const origin = lat && lng ? { label: 'Your location', city: '', lat: Number(lat), lng: Number(lng), precision: 'device' } : near ? resolvePlace(near) : null;
    if (near && !origin) throw new ApiError(404, `We couldn't find "${near}". Try a city, an area like "Koramangala", or a 6-digit PIN code.`, 'place_not_found');
    if (origin) {
      list = list.filter((t: Row) => t.latitude != null);
      list.forEach((t: Row) => (t.distanceKm = Math.round(distanceKm(origin, { lat: t.latitude, lng: t.longitude }) * 10) / 10));
      if (radius) list = list.filter((t: Row) => t.distanceKm <= radius);
    }
    const sort = q.get('sort') ?? (origin ? 'distance' : 'soonest');
    list.sort((a: Row, b: Row) =>
      sort === 'distance' && origin ? a.distanceKm - b.distanceKm : sort === 'fee_asc' ? a.feePaise - b.feePaise : sort === 'fee_desc' ? b.feePaise - a.feePaise : sort === 'experience' ? b.experienceYears - a.experienceYears : (a.nextAvailableAt ?? 'z').localeCompare(b.nextAvailableAt ?? 'z')
    );
    return { therapists: list.map(({ latitude: _a, longitude: _b, hasCoordinates: _c, ...t }: Row) => t), origin };
  }],
  ['GET', '/therapists/:slug', (p) => {
    const t = db.therapists.find((x: Row) => x.slug === p.slug && x.verificationStatus === 'verified');
    if (!t) fail(404, 'This therapist is not available.');
    expire();
    return {
      therapist: stats(t),
      slots: db.slots.filter((s: Row) => s.therapistId === t.id && slotOpen(s) && new Date(s.startsAt).getTime() > now() + 3600e3).sort((a: Row, b: Row) => a.startsAt.localeCompare(b.startsAt)).map((s: Row) => ({ ...s, status: 'open' })),
      reviews: db.reviews.filter((r: Row) => r.therapistId === t.id)
    };
  }],
  ['POST', '/bookings', (_p, body) => {
    const u = need('client');
    expire();
    const s = db.slots.find((x: Row) => x.id === body.slotId);
    if (!s || !slotOpen(s)) fail(409, 'Someone just reserved this slot. Please pick another time.');
    const t = db.therapists.find((x: Row) => x.id === s.therapistId);
    const sessionMode = body.sessionMode === 'in_person' ? 'in_person' : 'online';
    if (!t.sessionModes.includes(sessionMode)) fail(400, sessionMode === 'in_person' ? 'This therapist only sees people online.' : 'This therapist only sees people in person.');
    s.status = 'held';
    s.heldUntil = new Date(now() + 10 * 60e3).toISOString();
    const b = mkBooking(u, t, s, 'pending_payment');
    b.note = body.note ?? null;
    b.sessionMode = sessionMode;
    b.heldUntil = s.heldUntil;
    db.bookings.push(b);
    audit('booking.created', 'booking', b.id);
    return { booking: outBooking(b), checkout: checkout(b, u) };
  }],
  ['GET', '/bookings', () => {
    const u = need();
    expire();
    const mine = db.bookings.filter((b: Row) => b.status !== 'expired' && (u.role === 'admin' || b.clientId === u.id || db.therapists.find((t: Row) => t.id === b.therapistId)?.userId === u.id));
    return { bookings: mine.sort((a: Row, b: Row) => b.startsAt.localeCompare(a.startsAt)).map(outBooking) };
  }],
  ['GET', '/bookings/:id/checkout', (p) => {
    expire();
    const { b, u } = loadBooking(p.id);
    const live = b.status === 'pending_payment' && new Date(b.heldUntil).getTime() > now();
    return { booking: outBooking(b), checkout: live ? checkout(b, u) : null };
  }],
  ['GET', '/bookings/:id', (p) => ({ booking: outBooking(loadBooking(p.id).b) })],
  ['POST', '/bookings/:id/cancel', (p) => {
    const { b, isClient } = loadBooking(p.id);
    if (!['pending_payment', 'confirmed'].includes(b.status)) fail(409, 'This booking can no longer be cancelled.');
    if (b.status === 'confirmed' && isClient && new Date(b.startsAt).getTime() - now() < 24 * 3600e3)
      fail(409, 'Sessions can be cancelled for a full refund up to 24 hours before they start. Please message your therapist.');
    const refunded = b.paymentStatus === 'captured';
    b.status = 'cancelled';
    b.cancelledAt = new Date().toISOString();
    if (refunded) b.paymentStatus = 'refunded';
    const s = db.slots.find((x: Row) => x.id === b.slotId);
    if (s) s.status = 'open';
    audit('booking.cancelled', 'booking', b.id);
    return { booking: outBooking(b), refunded };
  }],
  ['POST', '/bookings/:id/complete', (p) => {
    const { b } = loadBooking(p.id);
    b.status = 'completed';
    return { booking: outBooking(b) };
  }],
  ['POST', '/bookings/:id/review', (p, body) => {
    const { b, u } = loadBooking(p.id);
    db.reviews = db.reviews.filter((r: Row) => r.bookingId !== b.id);
    db.reviews.push({ bookingId: b.id, therapistId: b.therapistId, rating: body.rating, comment: body.comment ?? '', author: u.fullName.split(' ')[0], createdAt: new Date().toISOString() });
    return { ok: true };
  }],
  ['POST', '/payments/mock/complete', (_p, body) => {
    const { b } = loadBooking(body.bookingId);
    if (b.status === 'pending_payment') {
      b.status = 'confirmed';
      b.paymentStatus = 'captured';
      const s = db.slots.find((x: Row) => x.id === b.slotId);
      s.status = 'booked';
      audit('booking.confirmed', 'booking', b.id);
    }
    return { booking: outBooking(b), outcome: 'confirmed' };
  }],
  ['GET', '/sessions/:id', (p) => {
    const { b, u, t, isClient } = loadBooking(p.id);
    const opensAt = new Date(new Date(b.startsAt).getTime() - 10 * 60e3);
    const closesAt = new Date(new Date(b.endsAt).getTime() + 30 * 60e3);
    const reason = !['confirmed', 'completed'].includes(b.status) ? 'not_confirmed' : b.sessionMode === 'in_person' ? 'in_person' : now() < opensAt.getTime() ? 'too_early' : now() > closesAt.getTime() ? 'ended' : 'preview';
    return {
      session: { bookingId: b.id, reference: b.reference, status: b.status, startsAt: b.startsAt, endsAt: b.endsAt, opensAt, closesAt, role: isClient ? 'client' : 'therapist', canJoin: false, blockedReason: reason, counterpart: isClient ? t.displayName : db.users.find((x: Row) => x.id === b.clientId).fullName, iceServers: [] },
      notes: { body: db.notes[`${b.id}:${u.id}`] ?? '', updatedAt: null }
    };
  }],
  ['PUT', '/sessions/:id/notes', (p, body) => {
    const { b, u } = loadBooking(p.id);
    db.notes[`${b.id}:${u.id}`] = body.body;
    return { updatedAt: new Date().toISOString() };
  }],
  ['GET', '/therapist/profile', () => ({ profile: stats(myTherapist()) })],
  ['PUT', '/therapist/profile', (_p, body) => {
    const t = myTherapist();
    const credChanged = t.licenseBody !== body.licenseBody || t.licenseNumber !== body.licenseNumber;
    const modes = body.sessionModes ?? t.sessionModes ?? ['online'];
    const tries = [body.pincode, body.locality && body.city ? `${body.locality}, ${body.city}` : '', body.locality, body.city].filter(Boolean);
    const cityAt = body.city ? resolvePlace(body.city) : null;
    const at = tries.map((x: string) => resolvePlace(x)).find((p) => p && (!cityAt || p.city === cityAt.city)) ?? null;
    if (body.pincode && !/^[1-9][0-9]{5}$/.test(body.pincode)) fail(400, 'PIN codes have 6 digits.');
    if (modes.includes('in_person') && !body.clinicAddress) fail(400, 'Add your clinic address to offer in-person sessions.');
    if (modes.includes('in_person') && !at) fail(400, 'We could not place that city, area or PIN code on the map. Check the spelling or try your PIN code.');
    Object.assign(t, body, { photoUrl: body.photoUrl || null, razorpayAccountId: body.razorpayAccountId || null, sessionModes: modes,
      city: body.city || at?.city || null, locality: body.locality || null, pincode: body.pincode || null, clinicAddress: body.clinicAddress || null, latitude: at?.lat ?? null, longitude: at?.lng ?? null });
    if (credChanged && t.verificationStatus === 'verified') t.verificationStatus = 'pending';
    if (t.verificationStatus === 'rejected') t.verificationStatus = 'pending';
    return { profile: stats(t) };
  }],
  ['GET', '/therapist/slots', () => {
    const t = myTherapist();
    return {
      slots: db.slots.filter((s: Row) => s.therapistId === t.id && new Date(s.startsAt).getTime() > now() - 86400e3).sort((a: Row, b: Row) => a.startsAt.localeCompare(b.startsAt)).map((s: Row) => {
        const b = db.bookings.find((x: Row) => x.slotId === s.id && ['pending_payment', 'confirmed', 'completed'].includes(x.status));
        return { ...s, status: slotOpen(s) ? 'open' : s.status, booking: b ? { id: b.id, reference: b.reference, clientName: db.users.find((u: Row) => u.id === b.clientId).fullName } : null };
      })
    };
  }],
  ['POST', '/therapist/slots', (_p, body) => {
    const t = myTherapist();
    let created = 0;
    for (const iso of body.startsAt as string[]) {
      const st = new Date(iso).getTime();
      const en = st + t.sessionMinutes * 60e3;
      if (db.slots.some((s: Row) => s.therapistId === t.id && new Date(s.startsAt).getTime() < en && new Date(s.endsAt).getTime() > st)) continue;
      db.slots.push({ id: uid(), therapistId: t.id, startsAt: new Date(st).toISOString(), endsAt: new Date(en).toISOString(), status: 'open', heldUntil: null });
      created++;
    }
    return { created, skipped: body.startsAt.length - created };
  }],
  ['DELETE', '/therapist/slots/:id', (p) => {
    const t = myTherapist();
    const s = db.slots.find((x: Row) => x.id === p.id && x.therapistId === t.id);
    if (!s || !slotOpen(s)) fail(409, 'Only open slots without bookings can be removed.');
    db.slots = db.slots.filter((x: Row) => x !== s);
    return { ok: true };
  }],
  ['GET', '/therapist/earnings', () => {
    const t = myTherapist();
    const bs = db.bookings.filter((b: Row) => b.therapistId === t.id);
    const sum = (st: string) => bs.filter((b: Row) => b.status === st).reduce((a: number, b: Row) => a + b.therapistPayoutPaise, 0);
    const n = (st: string) => bs.filter((b: Row) => b.status === st).length;
    return { earnedPaise: sum('completed'), upcomingPaise: sum('confirmed'), completed: n('completed'), upcoming: n('confirmed'), cancelled: n('cancelled') };
  }],
  ['GET', '/admin/overview', () => {
    need('admin');
    const live = db.bookings.filter((b: Row) => ['confirmed', 'completed'].includes(b.status));
    const sum = (k: string) => live.reduce((a: number, b: Row) => a + b[k], 0);
    const daily = Array.from({ length: 30 }, (_, i) => {
      const d = new Date(now() - (29 - i) * 86400e3).toISOString().slice(0, 10);
      const day = live.filter((b: Row) => b.createdAt.slice(0, 10) === d);
      return { day: d, grossPaise: day.reduce((a: number, b: Row) => a + b.amountPaise, 0), platformFeePaise: day.reduce((a: number, b: Row) => a + b.platformFeePaise, 0) };
    });
    const c = (st: string) => db.bookings.filter((b: Row) => b.status === st).length;
    return {
      grossPaise: sum('amountPaise'), platformFeePaise: sum('platformFeePaise'), therapistPayoutPaise: sum('therapistPayoutPaise'),
      upcoming: c('confirmed'), completed: c('completed'), cancelled: c('cancelled'), clients: db.users.filter((u: Row) => u.role === 'client').length,
      verifiedTherapists: db.therapists.filter((t: Row) => t.verificationStatus === 'verified').length, pendingTherapists: db.therapists.filter((t: Row) => t.verificationStatus === 'pending').length, daily
    };
  }],
  ['GET', '/admin/therapists', (_p, _b, q) => {
    need('admin');
    const st = q.get('status') ?? 'all';
    return { therapists: db.therapists.filter((t: Row) => st === 'all' || t.verificationStatus === st).map((t: Row) => ({ ...stats(t), email: db.users.find((u: Row) => u.id === t.userId)?.email })) };
  }],
  ['POST', '/admin/therapists/:id/verification', (p, body) => {
    need('admin');
    const t = db.therapists.find((x: Row) => x.id === p.id);
    if (!t) fail(404, 'Not found.');
    t.verificationStatus = body.status;
    t.verificationNote = body.note ?? null;
    audit(`therapist.${body.status}`, 'therapist', t.id);
    return { therapist: stats(t) };
  }],
  ['GET', '/admin/bookings', () => (need('admin'), { bookings: [...db.bookings].filter((b: Row) => b.status !== 'expired').sort((a: Row, b: Row) => b.createdAt.localeCompare(a.createdAt)).map(outBooking) })],
  ['GET', '/admin/audit', () => (need('admin'), { events: db.audit.slice(0, 100) })]
];

export async function mockApi(path: string, init: RequestInit & { json?: unknown }) {
  const method = (init.method ?? 'GET').toUpperCase();
  const [p, qs] = path.split('?');
  const q = new URLSearchParams(qs);
  await new Promise((r) => setTimeout(r, 120 + Math.random() * 180)); // feel like a network
  for (const [m, pattern, fn] of routes) {
    if (m !== method) continue;
    const keys: string[] = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '$');
    const hit = p.match(re);
    if (!hit) continue;
    const params = Object.fromEntries(keys.map((k, i) => [k, decodeURIComponent(hit[i + 1])]));
    const out = fn(params, (init.json as Row) ?? {}, q);
    save();
    return JSON.parse(JSON.stringify(out));
  }
  fail(404, 'Not found.');
}
