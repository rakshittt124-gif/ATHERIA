/**
 * Development seed: fictional demo therapists, a demo client and an admin.
 * Every profile here is invented sample data, not a real practitioner. Never run in production.
 */
import { pool, tx } from './pool.js';
import { migrate } from './migrate.js';
import { hashPassword } from '../lib/auth.js';
import { config } from '../config.js';
import { resolvePlace } from '../lib/places.js';

const DEMO_PASSWORD = 'aetheria-demo-123';

const therapists = [
  {
    name: 'Dr. Arundhati Sen', place: 'Salt Lake, Kolkata', pin: '700064', address: '2nd floor, CF-118, Sector I, Salt Lake', modes: ['online','in_person'], email: 'arundhati.demo@aetheria.local', title: 'Clinical Psychologist · Somatic therapy',
    focus: ['Burnout & Overwhelm', 'Anxiety & Overthinking'], languages: ['English', 'Hindi', 'Bengali'],
    approaches: ['Somatic Experiencing', 'CBT', 'Polyvagal-informed'], years: 14, fee: 1800,
    photo: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=640&q=80',
    bio: 'I work with people whose bodies are keeping score of years of overwork. Together we slow the nervous system down first, then make room for the harder conversations about pace, boundaries and what rest actually looks like for you.'
  },
  {
    name: 'Dr. Kabir Mehta', place: 'Hauz Khas, Delhi', pin: '110016', address: 'B-14, Hauz Khas Enclave', modes: ['online','in_person'], email: 'kabir.demo@aetheria.local', title: 'Psychiatrist & Psychotherapist',
    focus: ['Anxiety & Overthinking', 'Sleep & Rumination'], languages: ['English', 'Hindi', 'Punjabi'],
    approaches: ['EMDR', 'CBT-I', 'Psychodynamic'], years: 16, fee: 2200,
    photo: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=640&q=80',
    bio: 'Racing thoughts at 2am, panic that arrives out of nowhere, a mind that will not switch off. I combine an understanding of the biology with practical, evidence-based therapy so you leave each session with something you can use.'
  },
  {
    name: 'Meera Krishnan', place: 'Adyar, Chennai', pin: '600020', address: '12 Gandhi Nagar 1st Main Road, Adyar', modes: ['online','in_person'], email: 'meera.demo@aetheria.local', title: 'Relational & Attachment Therapist',
    focus: ['Relationship Clarity', 'Personal Growth'], languages: ['English', 'Tamil', 'Hindi'],
    approaches: ['Internal Family Systems', 'Gottman Method', 'Emotionally Focused'], years: 9, fee: 1600,
    photo: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=640&q=80',
    bio: 'Most of what hurts us happens between people, and most of what heals us does too. I help individuals and couples understand their patterns, say the difficult thing kindly, and build relationships that feel safe.'
  },
  {
    name: 'Dr. Rohan Deshmukh', place: 'Koregaon Park, Pune', pin: '411001', address: 'Lane 6, North Main Road, Koregaon Park', modes: ['online','in_person'], email: 'rohan.demo@aetheria.local', title: 'Existential & Career Therapist',
    focus: ['Career Crossroads', 'Burnout & Overwhelm'], languages: ['English', 'Hindi', 'Marathi'],
    approaches: ['Existential', 'ACT', 'Narrative'], years: 12, fee: 2000,
    photo: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=640&q=80',
    bio: 'For founders, engineers and creatives at a crossroads: the job that looks right on paper but feels wrong, the next step that will not come into focus, the voice that says you are not good enough. We work on purpose, not just productivity.'
  },
  {
    name: 'Ananya Chatterjee', place: 'Indiranagar, Bengaluru', pin: '560038', address: '100 Feet Road, HAL 2nd Stage, Indiranagar', modes: ['online','in_person'], email: 'ananya.demo@aetheria.local', title: 'Mindfulness-based Psychotherapist',
    focus: ['Personal Growth', 'Anxiety & Overthinking'], languages: ['English', 'Hindi', 'Bengali'],
    approaches: ['ACT', 'Mindfulness-Based CBT', 'Compassion-Focused'], years: 10, fee: 1500,
    photo: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=640&q=80',
    bio: 'Steadiness is a skill, not a personality trait. I teach practical tools from acceptance and commitment therapy and contemplative practice so you can meet difficult feelings without being run by them.'
  },
  {
    name: 'Farhan Qureshi', place: 'Banjara Hills, Hyderabad', pin: '500034', address: '', modes: ['online'], email: 'farhan.demo@aetheria.local', title: 'Counselling Psychologist · Grief & Transitions',
    focus: ['Grief & Loss', 'Relationship Clarity'], languages: ['English', 'Hindi', 'Urdu'],
    approaches: ['Grief Counselling', 'Person-Centred', 'Narrative'], years: 8, fee: 1400,
    photo: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=640&q=80',
    bio: 'Loss rearranges everything: a death, a breakup, a move, a version of yourself you have outgrown. I offer a calm, unhurried space to grieve honestly and find your footing again.'
  },
  {
    name: 'Ishita Kapoor', place: 'Bandra West, Mumbai', pin: '400050', address: '3rd floor, Hill Road, Bandra West', modes: ['online', 'in_person'],
    email: 'ishita.demo@aetheria.local', title: 'Counselling Psychologist · Young adults',
    focus: ['Anxiety & Overthinking', 'Relationship Clarity'], languages: ['English', 'Hindi'],
    approaches: ['CBT', 'Schema Therapy', 'Person-Centred'], years: 7, fee: 2500, photo: null,
    bio: 'Your twenties and thirties can feel like everyone else got the manual. I work with young adults on anxiety, self-worth and relationships, in a room that feels more like a conversation than a clinic.'
  },
  {
    name: 'Vikram Rao', place: 'Koramangala, Bengaluru', pin: '560034', address: '5th Block, 80 Feet Road, Koramangala', modes: ['online', 'in_person'],
    email: 'vikram.demo@aetheria.local', title: 'Psychotherapist · Men\'s mental health',
    focus: ['Burnout & Overwhelm', 'Career Crossroads'], languages: ['English', 'Kannada', 'Telugu'],
    approaches: ['ACT', 'Solution-Focused', 'Psychodynamic'], years: 11, fee: 1900, photo: null,
    bio: 'Many of the men I see were taught to fix things, not feel them. We make space for both: practical tools for stress and work, and room for the things that are harder to say out loud.'
  },
  {
    name: 'Sana Sheikh', place: 'Powai, Mumbai', pin: '400076', address: '', modes: ['online'],
    email: 'sana.demo@aetheria.local', title: 'Trauma-informed Therapist',
    focus: ['Grief & Loss', 'Anxiety & Overthinking'], languages: ['English', 'Hindi', 'Urdu', 'Marathi'],
    approaches: ['EMDR', 'Somatic Experiencing', 'Narrative'], years: 9, fee: 1700, photo: null,
    bio: 'Trauma is not what happened to you, it is what keeps happening inside you afterwards. I go at your pace, with your nervous system leading, and never push you into a story before you are ready.'
  },
  {
    name: 'Dr. Aditya Nair', place: 'Kakkanad, Kochi', pin: '682030', address: 'Infopark Road, Kakkanad', modes: ['online', 'in_person'],
    email: 'aditya.demo@aetheria.local', title: 'Clinical Psychologist · Sleep & mood',
    focus: ['Sleep & Rumination', 'Personal Growth'], languages: ['English', 'Malayalam', 'Tamil'],
    approaches: ['CBT-I', 'Behavioural Activation', 'Mindfulness-Based CBT'], years: 13, fee: 1600, photo: null,
    bio: 'When sleep goes, everything gets harder. I use structured, evidence-based programmes for insomnia and low mood, and we track what is actually changing week by week.'
  },
  {
    name: 'Priya Malhotra', place: 'DLF Phase 1, Gurugram', pin: '122002', address: 'C-Block Market, DLF Phase 1', modes: ['in_person'],
    email: 'priya.demo@aetheria.local', title: 'Couples & Family Therapist',
    focus: ['Relationship Clarity', 'Grief & Loss'], languages: ['English', 'Hindi', 'Punjabi'],
    approaches: ['Gottman Method', 'Emotionally Focused', 'Family Systems'], years: 15, fee: 3000, photo: null,
    bio: 'Couples and families come to me when the same argument keeps happening in different clothes. We slow it down, find what each person is really asking for, and practise new ways to respond.'
  },
  {
    name: 'Tanvi Joshi', place: 'Lajpat Nagar, Delhi', pin: '110024', address: 'Ring Road, Lajpat Nagar IV', modes: ['online', 'in_person'],
    email: 'tanvi.demo@aetheria.local', title: 'Counselling Psychologist · Students & early careers',
    focus: ['Career Crossroads', 'Anxiety & Overthinking'], languages: ['English', 'Hindi', 'Gujarati'],
    approaches: ['CBT', 'ACT', 'Career Counselling'], years: 6, fee: 1200, photo: null,
    bio: 'Exams, first jobs, family expectations, comparing yourself to everyone online. I help students and early-career professionals make decisions from steadiness instead of panic.'
  }
];

const SLOT_HOURS_IST = [10, 12, 16, 18, 20];

/** Build slot start times (UTC) for the next `days` days at the given IST hours. */
function upcomingSlots(days: number, seed: number) {
  const out: Date[] = [];
  const now = new Date();
  for (let d = 0; d < days; d++) {
    for (const [i, hour] of SLOT_HOURS_IST.entries()) {
      if ((d + i + seed) % 3 === 0) continue; // vary availability between therapists
      const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + d, hour, 0));
      const start = new Date(base.getTime() - 330 * 60 * 1000); // IST is UTC+5:30
      if (start.getTime() > Date.now() + 2 * 3600 * 1000) out.push(start);
    }
  }
  return out;
}

async function seed() {
  if (config.NODE_ENV === 'production' && !process.argv.includes('--force')) {
    throw new Error('Refusing to seed demo data in production.');
  }
  await migrate();
  const hash = await hashPassword(DEMO_PASSWORD);

  await tx(async (db) => {
    for (const [idx, t] of therapists.entries()) {
      const { rows } = await db.query(
        `insert into users(email, password_hash, full_name, role) values ($1,$2,$3,'therapist')
         on conflict ((lower(email))) do update set full_name = excluded.full_name returning id`,
        [t.email, hash, t.name]
      );
      const place = resolvePlace(t.pin)!;
      const slug = t.name.toLowerCase().replace(/^dr\.\s*/, '').replace(/[^a-z]+/g, '-');
      const { rows: tp } = await db.query(
        `insert into therapist_profiles(user_id, slug, display_name, title, bio, focus_areas, languages, approaches,
           experience_years, fee_paise, license_body, license_number, photo_url, verification_status, verification_note,
           city, locality, pincode, clinic_address, latitude, longitude, session_modes)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'Demo profile',$11,$12,'verified','Fictional demo profile',
           $13,$14,$15,$16,$17,$18,$19)
         on conflict (user_id) do update set bio = excluded.bio, city = excluded.city, locality = excluded.locality,
           pincode = excluded.pincode, clinic_address = excluded.clinic_address, latitude = excluded.latitude,
           longitude = excluded.longitude, session_modes = excluded.session_modes
         returning id`,
        [rows[0].id, slug, t.name, t.title, t.bio, t.focus, t.languages, t.approaches, t.years, t.fee * 100,
          `DEMO-${String(idx + 1).padStart(4, '0')}`, t.photo,
          place.city, t.place.split(',')[0], t.pin, t.address || null, place.lat, place.lng, t.modes]
      );
      for (const start of upcomingSlots(14, idx)) {
        await db.query(
          `insert into availability_slots(therapist_id, starts_at, ends_at) values ($1,$2,$3) on conflict do nothing`,
          [tp[0].id, start, new Date(start.getTime() + 50 * 60 * 1000)]
        );
      }
    }
    await db.query(
      `insert into users(email, password_hash, full_name, role, wellness_goal)
       values ('client.demo@aetheria.local',$1,'Aarav Demo','client','Sleep better and worry less')
       on conflict ((lower(email))) do nothing`,
      [hash]
    );
    await db.query(
      `insert into users(email, password_hash, full_name, role)
       values ('admin.demo@aetheria.local',$1,'Demo Admin','admin')
       on conflict ((lower(email))) do nothing`,
      [hash]
    );
  });

  console.log('Seeded demo data. Every demo account uses the password:', DEMO_PASSWORD);
  console.log('  client:    client.demo@aetheria.local');
  console.log('  therapist: arundhati.demo@aetheria.local (and the other *.demo@aetheria.local therapists)');
  console.log('  admin:     admin.demo@aetheria.local');
}

seed()
  .then(() => pool.end())
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
