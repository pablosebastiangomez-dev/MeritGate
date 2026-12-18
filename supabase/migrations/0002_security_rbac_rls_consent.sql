-- MeritGate Security Hardening Migration:
-- 1. Server-authoritative RBAC (`user_roles`)
-- 2. Strict owner-scoped `events` persistence (`owner_id = auth.uid()`)
-- 3. `event_rsvps` & single-use QR nonce `door_checkins` replay protection
-- 4. Persisted `user_consents` with version, withdrawal, and deletion request hooks
-- 5. Hardened RLS preventing cross-attendee PII / behavioral score exposure
-- ZERO private keys or signing secrets are ever stored in PostgreSQL.

-- 1. Server-Authoritative User Roles (cannot be self-escalated by clients)
create table if not exists public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'attendee' check (role in ('attendee', 'organizer', 'admin')),
  assigned_at timestamptz not null default now()
);

alter table public.user_roles enable row level security;

drop policy if exists "Users read own role" on public.user_roles;
create policy "Users read own role"
  on public.user_roles for select
  using (auth.uid() = user_id);

-- 2. Extend `events` with owner_id, metadata, and anchor sync lifecycle
alter table public.events
  add column if not exists owner_id uuid references auth.users (id) on delete cascade,
  add column if not exists venue text,
  add column if not exists neighborhood text,
  add column if not exists max_capacity integer check (max_capacity is null or max_capacity > 0),
  add column if not exists description text,
  add column if not exists status text not null default 'published' check (status in ('draft', 'published', 'archived')),
  add column if not exists sync_status text not null default 'pending_anchor' check (sync_status in ('pending_anchor', 'anchored', 'sync_error')),
  add column if not exists soroban_tx_hash text;

create index if not exists idx_events_owner_status on public.events (owner_id, status);

drop policy if exists "Public read curated events" on public.events;
create policy "Public read published curated events"
  on public.events for select
  using (status = 'published' or owner_id = auth.uid());

drop policy if exists "Organizers insert own events" on public.events;
create policy "Organizers insert own events"
  on public.events for insert
  with check (
    owner_id = auth.uid()
    and exists (
      select 1 from public.organizers o
      where o.auth_user_id = auth.uid() and o.approved = true
    )
  );

drop policy if exists "Organizers update own events" on public.events;
create policy "Organizers update own events"
  on public.events for update
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "Organizers delete own events" on public.events;
create policy "Organizers delete own events"
  on public.events for delete
  using (owner_id = auth.uid());

-- 3. Tighten Attendee Profile RLS (prevent cross-attendee PII / score reads)
drop policy if exists "Attendees read own profile" on public.attendees;
create policy "Attendees strictly read own profile"
  on public.attendees for select
  using (auth.uid() = auth_user_id);

-- 4. Event RSVPs
create table if not exists public.event_rsvps (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  attendee_user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'confirmed' check (status in ('confirmed', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (event_id, attendee_user_id)
);

alter table public.event_rsvps enable row level security;

drop policy if exists "Attendees manage own RSVPs" on public.event_rsvps;
create policy "Attendees manage own RSVPs"
  on public.event_rsvps for all
  using (attendee_user_id = auth.uid())
  with check (attendee_user_id = auth.uid());

drop policy if exists "Organizers read RSVPs for own events" on public.event_rsvps;
create policy "Organizers read RSVPs for own events"
  on public.event_rsvps for select
  using (
    exists (
      select 1 from public.events e
      where e.id = event_id and e.owner_id = auth.uid()
    )
  );

-- 5. Door Check-Ins with Single-Use Nonce Replay Protection
create table if not exists public.door_checkins (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  attendee_user_id uuid not null references auth.users (id) on delete cascade,
  nonce_hash text not null unique,
  token_expires_at timestamptz not null,
  validated_by uuid not null references auth.users (id),
  soroban_tx_hash text,
  created_at timestamptz not null default now()
);

create index if not exists idx_door_checkins_event on public.door_checkins (event_id, created_at desc);

alter table public.door_checkins enable row level security;

drop policy if exists "Attendees read own checkins" on public.door_checkins;
create policy "Attendees read own checkins"
  on public.door_checkins for select
  using (attendee_user_id = auth.uid());

drop policy if exists "Organizers manage checkins for own events" on public.door_checkins;
create policy "Organizers manage checkins for own events"
  on public.door_checkins for all
  using (
    exists (
      select 1 from public.events e
      where e.id = event_id and e.owner_id = auth.uid()
    )
  )
  with check (
    validated_by = auth.uid()
    and exists (
      select 1 from public.events e
      where e.id = event_id and e.owner_id = auth.uid()
    )
  );

-- 6. User Consent & Data Deletion Request Ledger
create table if not exists public.user_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  consent_version text not null,
  purpose text not null,
  granted boolean not null default true,
  granted_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  deletion_requested_at timestamptz,
  unique (user_id, purpose)
);

alter table public.user_consents enable row level security;

drop policy if exists "Users manage own consent records" on public.user_consents;
create policy "Users manage own consent records"
  on public.user_consents for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
