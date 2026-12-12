-- MeritGate Supabase Schema & Row-Level Security (RLS) Migration
-- Stores ONLY public Stellar wallet addresses, off-chain metadata, AI review audits,
-- and indexed Soroban ledger events. NEVER store private keys or secret seeds.

create extension if not exists pgcrypto;

-- 1. Reputation Tier Enum
do $$ begin
  create type public.reputation_tier as enum ('Restricted', 'New', 'Silver', 'Gold');
exception
  when duplicate_object then null;
end $$;

-- 2. Manually Approved Organizers (5 free events for early adopters -> 3 for standard)
create table if not exists public.organizers (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  display_name text not null,
  stellar_address text not null unique check (stellar_address ~ '^G[A-Z2-7]{55}$'),
  approved boolean not null default false,
  approved_at timestamptz,
  early_adopter boolean not null default false,
  free_events_granted integer not null default 3 check (free_events_granted in (3, 5)),
  free_events_remaining integer not null default 3 check (free_events_remaining >= 0),
  events_created integer not null default 0 check (events_created >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Curated Events
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  soroban_event_id bigint not null unique,
  organizer_id uuid not null references public.organizers (id) on delete cascade,
  title text not null,
  location text,
  starts_at timestamptz not null,
  min_tier public.reputation_tier not null default 'New' check (min_tier <> 'Restricted'),
  is_free_event boolean not null default true,
  fee_per_checkin_stroops bigint not null default 0 check (fee_per_checkin_stroops >= 0),
  validated_checkins integer not null default 0 check (validated_checkins >= 0),
  created_at timestamptz not null default now()
);

-- 4. Attendee Reputation Profiles
create table if not exists public.attendees (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  display_name text not null,
  stellar_address text not null unique check (stellar_address ~ '^G[A-Z2-7]{55}$'),
  tier public.reputation_tier not null default 'New',
  trust_score integer not null default 50 check (trust_score between 0 and 100),
  ai_summary text not null default 'Newly onboarded attendee awaiting first validated event.',
  last_audit_hash text,
  validated_checkins integer not null default 0 check (validated_checkins >= 0),
  updated_at timestamptz not null default now()
);

-- 5. Post-Event Organizer Reviews & AI Audit Payloads
create table if not exists public.event_reviews (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  organizer_id uuid not null references public.organizers (id) on delete cascade,
  attendee_id uuid not null references public.attendees (id) on delete cascade,
  punctuality_score smallint not null check (punctuality_score between 1 and 5),
  conduct_score smallint not null check (conduct_score between 1 and 5),
  contribution_score smallint not null check (contribution_score between 1 and 5),
  no_show_or_disruption boolean not null default false,
  organizer_notes text not null default '',
  bias_flags jsonb not null default '[]'::jsonb,
  recommended_tier public.reputation_tier not null,
  resulting_trust_score integer not null check (resulting_trust_score between 0 and 100),
  ai_summary text not null,
  audit_hash text not null unique,
  soroban_tx_hash text,
  created_at timestamptz not null default now()
);

-- 6. Public Verification Ledger (Indexed On-Chain Check-Ins, Exclusions, Tier Updates, Fees)
create table if not exists public.verification_ledger (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('checkin', 'tier_update', 'fee')),
  status text not null check (status in ('Validated', 'Excluded', 'Tier Committed', 'Fee Settled')),
  event_id uuid references public.events (id) on delete set null,
  attendee_stellar_address text not null check (attendee_stellar_address ~ '^G[A-Z2-7]{55}$'),
  detail text not null,
  hash text not null,
  fee_stroops bigint not null default 0 check (fee_stroops >= 0),
  recorded_at timestamptz not null default now()
);

create index if not exists idx_ledger_category_recorded on public.verification_ledger (category, recorded_at desc);
create index if not exists idx_ledger_attendee on public.verification_ledger (attendee_stellar_address);
create index if not exists idx_events_organizer on public.events (organizer_id);

-- Row-Level Security (RLS)
alter table public.organizers enable row level security;
alter table public.events enable row level security;
alter table public.attendees enable row level security;
alter table public.event_reviews enable row level security;
alter table public.verification_ledger enable row level security;

-- Public read access for transparent verification ledger, curated events, and approved organizer badges
create policy "Public read verification ledger"
  on public.verification_ledger for select
  using (true);

create policy "Public read curated events"
  on public.events for select
  using (true);

create policy "Public read approved organizers"
  on public.organizers for select
  using (approved = true or auth.uid() = auth_user_id);

-- Attendees can read their own pass; approved organizers can read attendee tier status for gating
create policy "Attendees read own profile"
  on public.attendees for select
  using (auth.uid() = auth_user_id or exists (
    select 1 from public.organizers o where o.auth_user_id = auth.uid() and o.approved = true
  ));

-- Organizers can insert reviews only for their own events (AI auditor service commits updates via service role)
create policy "Approved organizers create reviews for own events"
  on public.event_reviews for insert
  with check (
    exists (
      select 1
      from public.organizers o
      join public.events e on e.organizer_id = o.id
      where o.id = organizer_id
        and o.auth_user_id = auth.uid()
        and o.approved = true
        and e.id = event_id
    )
  );

create policy "Organizers and reviewed attendees read own reviews"
  on public.event_reviews for select
  using (
    exists (select 1 from public.organizers o where o.id = organizer_id and o.auth_user_id = auth.uid())
    or exists (select 1 from public.attendees a where a.id = attendee_id and a.auth_user_id = auth.uid())
  );
