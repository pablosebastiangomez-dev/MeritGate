-- MeritGate Post-Commit Audit Hardening Migration (0003):
-- 1. Defense-in-depth privilege revocation on `public.user_roles` (prevents self-escalation via INSERT/UPDATE/DELETE)
-- 2. Atomic, transactional QR door check-in nonce consumption RPC (`consume_door_checkin_nonce`)
-- 3. Auditable data deletion request ledger (`data_deletion_requests`) + atomic RPC (`request_user_data_deletion`)
-- ZERO private keys or signing secrets are ever stored in PostgreSQL.

-- 1. Defense-in-depth: strictly revoke write privileges on `user_roles` from client roles
revoke insert, update, delete on table public.user_roles from anon, authenticated;

-- 2. Atomic Server-Side QR Anti-Replay RPC
-- Validates event ownership (`owner_id = auth.uid()`), locks the event row (`FOR UPDATE`),
-- enforces server-side token TTL (`p_token_expires_at > now()`), and consumes `p_nonce_hash`
-- atomically via the UNIQUE constraint on `door_checkins.nonce_hash`.
create or replace function public.consume_door_checkin_nonce(
  p_event_id uuid,
  p_attendee_user_id uuid,
  p_nonce_hash text,
  p_token_expires_at timestamptz,
  p_soroban_tx_hash text default null
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_caller uuid := auth.uid();
  v_event_owner uuid;
  v_checkin_id uuid;
begin
  if v_caller is null then
    raise exception 'AUTH_REQUIRED: Authenticated organizer session required.' using errcode = '42501';
  end if;

  if p_nonce_hash is null or length(trim(p_nonce_hash)) < 32 then
    raise exception 'INVALID_NONCE: Nonce hash must be at least 32 characters.' using errcode = '22023';
  end if;

  if p_token_expires_at is null or p_token_expires_at <= now() then
    raise exception 'QR_TOKEN_EXPIRED: Pass QR token has expired.' using errcode = '22023';
  end if;

  -- Lock event row to serialize concurrent door check-ins and verify ownership
  select e.owner_id
    into v_event_owner
  from public.events e
  where e.id = p_event_id
  for update;

  if v_event_owner is null or v_event_owner <> v_caller then
    raise exception 'FORBIDDEN_EVENT_OWNER: Caller does not own this event.' using errcode = '42501';
  end if;

  insert into public.door_checkins (
    event_id,
    attendee_user_id,
    nonce_hash,
    token_expires_at,
    validated_by,
    soroban_tx_hash
  )
  values (
    p_event_id,
    p_attendee_user_id,
    trim(p_nonce_hash),
    p_token_expires_at,
    v_caller,
    p_soroban_tx_hash
  )
  returning id into v_checkin_id;

  return v_checkin_id;
exception
  when unique_violation then
    raise exception 'QR_NONCE_REPLAYED: Single-use QR nonce has already been consumed.' using errcode = '23505';
end;
$$;

revoke all on function public.consume_door_checkin_nonce(uuid, uuid, text, timestamptz, text) from public, anon;
grant execute on function public.consume_door_checkin_nonce(uuid, uuid, text, timestamptz, text) to authenticated;

-- 3. Auditable Data Deletion Request Ledger & Atomic Withdrawal RPC
create table if not exists public.data_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  ticket_ref text not null unique,
  consent_version text not null,
  reason text not null default 'user_withdrawal',
  status text not null default 'queued' check (status in ('queued', 'processing', 'completed')),
  requested_at timestamptz not null default now(),
  processed_at timestamptz
);

create index if not exists idx_deletion_requests_user on public.data_deletion_requests (user_id, requested_at desc);

alter table public.data_deletion_requests enable row level security;

drop policy if exists "Users read own deletion requests" on public.data_deletion_requests;
create policy "Users read own deletion requests"
  on public.data_deletion_requests for select
  using (user_id = auth.uid());

drop policy if exists "Users create own deletion requests" on public.data_deletion_requests;
create policy "Users create own deletion requests"
  on public.data_deletion_requests for insert
  with check (user_id = auth.uid() and status = 'queued');

-- Prevent clients from mutating or erasing their own deletion audit tickets
revoke update, delete on table public.data_deletion_requests from anon, authenticated;

create or replace function public.request_user_data_deletion(
  p_consent_version text,
  p_reason text default 'user_withdrawal'
)
returns text
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_caller uuid := auth.uid();
  v_ticket_ref text;
  v_now timestamptz := now();
begin
  if v_caller is null then
    raise exception 'AUTH_REQUIRED: Authenticated session required.' using errcode = '42501';
  end if;

  v_ticket_ref := 'DEL-' || to_char(v_now at time zone 'UTC', 'YYYYMMDDHH24MISS') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.user_consents (
    user_id,
    consent_version,
    purpose,
    granted,
    granted_at,
    withdrawn_at,
    deletion_requested_at
  )
  values (
    v_caller,
    coalesce(nullif(trim(p_consent_version), ''), '2026-12-v2'),
    'attendance_and_reputation_evaluation',
    false,
    v_now,
    v_now,
    v_now
  )
  on conflict (user_id, purpose) do update
    set granted = false,
        withdrawn_at = v_now,
        deletion_requested_at = v_now,
        consent_version = excluded.consent_version;

  insert into public.data_deletion_requests (
    user_id,
    ticket_ref,
    consent_version,
    reason,
    status,
    requested_at
  )
  values (
    v_caller,
    v_ticket_ref,
    coalesce(nullif(trim(p_consent_version), ''), '2026-12-v2'),
    coalesce(nullif(trim(p_reason), ''), 'user_withdrawal'),
    'queued',
    v_now
  );

  return v_ticket_ref;
end;
$$;

revoke all on function public.request_user_data_deletion(text, text) from public, anon;
grant execute on function public.request_user_data_deletion(text, text) to authenticated;
