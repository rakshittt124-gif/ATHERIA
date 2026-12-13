/**
 * Development seed: fictional demo therapists, a demo client and an admin.
 * Every profile here is invented sample data, not a real practitioner. Never run in production.
 */
import { pool, tx } from './pool.js';
import { migrate } from './migrate.js';
import { hashPassword } from '../lib/auth.js';
import { config } from '../config.js';

const DEMO_PASSWORD = 'aetheria-demo-123';

const therapists = [
  {
    name: 'Dr. Arundhati Sen', email: 'arundhati.demo@aetheria.local', title: 'Clinical Psychologist · Somatic therapy',
    focus: ['Burnout & Overwhelm', 'Anxiety & Overthinking'], languages: ['English', 'Hindi', 'Bengali'],
    approaches: ['Somatic Experiencing', 'CBT', 'Polyvagal-informed'], years: 14, fee: 1800,
    photo: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=640&q=80',
    bio: 'I work with people whose bodies are keeping score of years of overwork. Together we slow the nervous system down first, then make room for the harder conversations about pace, boundaries and what rest actually looks like for you.'
  },
  {
    name: 'Dr. Kabir Mehta', email: 'kabir.demo@aetheria.local', title: 'Psychiatrist & Psychotherapist',
    focus: ['Anxiety & Overthinking', 'Sleep & Rumination'], languages: ['English', 'Hindi', 'Punjabi'],
    approaches: ['EMDR', 'CBT-I', 'Psychodynamic'], years: 16, fee: 2200,
    photo: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=640&q=80',
    bio: 'Racing thoughts at 2am, panic that arrives out of nowhere, a mind that will not switch off. I combine an understanding of the biology with practical, evidence-based therapy so you leave each session with something you can use.'
  },
  {
    name: 'Meera Krishnan', email: 'meera.demo@aetheria.local', title: 'Relational & Attachment Therapist',
    focus: ['Relationship Clarity', 'Personal Growth'], languages: ['English', 'Tamil', 'Hindi'],
    approaches: ['Internal Family Systems', 'Gottman Method', 'Emotionally Focused'], years: 9, fee: 1600,
    photo: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=640&q=80',
    bio: 'Most of what hurts us happens between people, and most of what heals us does too. I help individuals and couples understand their patterns, say the difficult thing kindly, and build relationships that feel safe.'
  },
  {
    name: 'Dr. Rohan Deshmukh', email: 'rohan.demo@aetheria.local', title: 'Existential & Career Therapist',
    focus: ['Career Crossroads', 'Burnout & Overwhelm'], languages: ['English', 'Hindi', 'Marathi'],
    approaches: ['Existential', 'ACT', 'Narrative'], years: 12, fee: 2000,
    photo: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=640&q=80',
    bio: 'For founders, engineers and creatives at a crossroads: the job that looks right on paper but feels wrong, the next step that will not come into focus, the voice that says you are not good enough. We work on purpose, not just productivity.'
  },
  {
    name: 'Ananya Chatterjee', email: 'ananya.demo@aetheria.local', title: 'Mindfulness-based Psychotherapist',
    focus: ['Personal Growth', 'Anxiety & Overthinking'], languages: ['English', 'Hindi', 'Bengali'],
    approaches: ['ACT', 'Mindfulness-Based CBT', 'Compassion-Focused'], years: 10, fee: 1500,
    photo: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=640&q=80',
    bio: 'Steadiness is a skill, not a personality trait. I teach practical tools from acceptance and commitment therapy and contemplative practice so you can meet difficult feelings without being run by them.'
  },
  {
    name: 'Farhan Qureshi', email: 'farhan.demo@aetheria.local', title: 'Counselling Psychologist · Grief & Transitions',
    focus: ['Grief & Loss', 'Relationship Clarity'], languages: ['English', 'Hindi', 'Urdu'],
    approaches: ['Grief Counselling', 'Person-Centred', 'Narrative'], years: 8, fee: 1400,
    photo: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=640&q=80',
    bio: 'Loss rearranges everything: a death, a breakup, a move, a version of yourself you have outgrown. I offer a calm, unhurried space to grieve honestly and find your footing again.'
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
      const slug = t.name.toLowerCase().replace(/^dr\.\s*/, '').replace(/[^a-z]+/g, '-');
      const { rows: tp } = await db.query(
        `insert into therapist_profiles(user_id, slug, display_name, title, bio, focus_areas, languages, approaches,
           experience_years, fee_paise, license_body, license_number, photo_url, verification_status, verification_note)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'Demo profile',$11,$12,'verified','Fictional demo profile')
         on conflict (user_id) do update set bio = excluded.bio returning id`,
        [rows[0].id, slug, t.name, t.title, t.bio, t.focus, t.languages, t.approaches, t.years, t.fee * 100,
          `DEMO-${String(idx + 1).padStart(4, '0')}`, t.photo]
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
  console.log('  therapist: arundhati.demo@aetheria.local');
  console.log('  admin:     admin.demo@aetheria.local');
}

seed()
  .then(() => pool.end())
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
