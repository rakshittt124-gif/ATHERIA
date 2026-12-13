-- Aetheria core schema. Money is stored as integer paise; all times are timestamptz (UTC).
create extension if not exists pgcrypto;

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  password_hash text not null,
  full_name text not null,
  role text not null default 'client' check (role in ('client', 'therapist', 'admin')),
  wellness_goal text,
  token_version integer not null default 0,
  created_at timestamptz not null default now()
);
create unique index users_email_lower_idx on users (lower(email));

create table therapist_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references users(id) on delete cascade,
  slug text not null unique,
  display_name text not null,
  title text not null,
  bio text not null default '',
  focus_areas text[] not null default '{}',
  languages text[] not null default '{}',
  approaches text[] not null default '{}',
  experience_years integer not null default 0 check (experience_years between 0 and 70),
  fee_paise integer not null check (fee_paise between 10000 and 5000000),
  session_minutes integer not null default 50 check (session_minutes between 20 and 120),
  license_body text not null default '',
  license_number text not null default '',
  photo_url text,
  razorpay_account_id text,
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'verified', 'rejected')),
  verification_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index therapist_profiles_status_idx on therapist_profiles (verification_status);

create table availability_slots (
  id uuid primary key default gen_random_uuid(),
  therapist_id uuid not null references therapist_profiles(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'open' check (status in ('open', 'held', 'booked')),
  held_until timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  unique (therapist_id, starts_at)
);
create index availability_slots_lookup_idx on availability_slots (therapist_id, starts_at);

create table bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  client_id uuid not null references users(id) on delete restrict,
  therapist_id uuid not null references therapist_profiles(id) on delete restrict,
  slot_id uuid not null references availability_slots(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'pending_payment'
    check (status in ('pending_payment', 'confirmed', 'completed', 'cancelled', 'expired')),
  note text,
  amount_paise integer not null,
  therapist_payout_paise integer not null,
  platform_fee_paise integer not null,
  commission_bps integer not null,
  cancelled_at timestamptz,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (therapist_payout_paise + platform_fee_paise = amount_paise)
);
-- Only one live booking may own a slot at a time.
create unique index bookings_live_slot_idx on bookings (slot_id)
  where status in ('pending_payment', 'confirmed', 'completed');
create index bookings_client_idx on bookings (client_id, starts_at desc);
create index bookings_therapist_idx on bookings (therapist_id, starts_at desc);

create table payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete restrict,
  provider text not null check (provider in ('razorpay', 'mock')),
  order_id text not null unique,
  payment_id text unique,
  amount_paise integer not null,
  status text not null default 'created' check (status in ('created', 'captured', 'failed', 'refunded')),
  refund_id text,
  transfer_ids text[] not null default '{}',
  raw jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_booking_idx on payments (booking_id);

-- Webhook idempotency: every delivered event id is recorded once.
create table webhook_events (
  id text primary key,
  provider text not null,
  event text not null,
  payload jsonb not null,
  received_at timestamptz not null default now()
);

-- Private notes: each participant's notes are visible only to their author.
create table session_notes (
  booking_id uuid not null references bookings(id) on delete cascade,
  author_id uuid not null references users(id) on delete cascade,
  body text not null default '',
  updated_at timestamptz not null default now(),
  primary key (booking_id, author_id)
);

create table reviews (
  booking_id uuid primary key references bookings(id) on delete cascade,
  therapist_id uuid not null references therapist_profiles(id) on delete cascade,
  client_id uuid not null references users(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);
create index reviews_therapist_idx on reviews (therapist_id);

create table audit_log (
  id bigserial primary key,
  actor_id uuid references users(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  detail jsonb,
  created_at timestamptz not null default now()
);
