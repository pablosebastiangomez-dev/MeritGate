-- MeritGate Migration 0005: Expand `event_rsvps.status` for Attendee Dashboard
-- Adds `pending` and `rejected` alongside `confirmed` and `cancelled` on `public.event_rsvps`
-- without weakening RLS or touching `user_roles`, `organizers`, or `user_consents`.

-- 1. Re-assert least-privilege grants for authenticated users
grant select, insert, update on table public.event_rsvps to authenticated;

-- 2. Expand CHECK constraint on `public.event_rsvps.status` idempotently
do $$
declare
  v_constraint_name text;
begin
  select c.conname
    into v_constraint_name
  from pg_constraint c
  join pg_class t on t.oid = c.conrelid
  join pg_namespace n on n.oid = t.relnamespace
  where n.nspname = 'public'
    and t.relname = 'event_rsvps'
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) ilike '%status%';

  if v_constraint_name is not null then
    execute format('alter table public.event_rsvps drop constraint %I', v_constraint_name);
  end if;
end
$$;

alter table public.event_rsvps
  add constraint event_rsvps_status_check
  check (status in ('confirmed', 'pending', 'rejected', 'cancelled'));

-- 3. Re-assert strict RLS policies on `public.event_rsvps`
alter table public.event_rsvps enable row level security;

drop policy if exists "Attendees select own RSVPs" on public.event_rsvps;
drop policy if exists "Attendees insert own RSVPs for published events" on public.event_rsvps;
drop policy if exists "Attendees update own RSVPs" on public.event_rsvps;
drop policy if exists "Organizers update RSVPs for own events" on public.event_rsvps;

create policy "Attendees select own RSVPs"
  on public.event_rsvps for select
  to authenticated
  using (attendee_user_id = auth.uid());

create policy "Attendees insert own RSVPs for published events"
  on public.event_rsvps for insert
  to authenticated
  with check (
    attendee_user_id = auth.uid()
    and status in ('confirmed', 'pending', 'cancelled')
    and exists (
      select 1 from public.events e
      where e.id = event_id and e.status = 'published'
    )
  );

-- Attendees can update their own non-rejected RSVPs (cannot self-approve a rejected registration)
create policy "Attendees update own RSVPs"
  on public.event_rsvps for update
  to authenticated
  using (
    attendee_user_id = auth.uid()
    and status <> 'rejected'
  )
  with check (
    attendee_user_id = auth.uid()
    and status in ('confirmed', 'pending', 'cancelled')
  );

-- Event owners can approve, mark pending, or reject RSVPs for their own events
create policy "Organizers update RSVPs for own events"
  on public.event_rsvps for update
  to authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_id and e.owner_id = auth.uid()
    )
  )
  with check (
    status in ('confirmed', 'pending', 'rejected', 'cancelled')
    and exists (
      select 1 from public.events e
      where e.id = event_id and e.owner_id = auth.uid()
    )
  );

-- 4. Keep `confirm_event_rsvp` aligned and guard against overwriting a rejected RSVP
create or replace function public.confirm_event_rsvp(
  p_event_id uuid,
  p_status text default 'confirmed'
)
returns table (
  rsvp_id uuid,
  event_id uuid,
  status text,
  created_at timestamptz
)
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_caller uuid := auth.uid();
  v_event_status text;
  v_max_capacity integer;
  v_current_confirmed integer;
  v_existing_status text;
begin
  if v_caller is null then
    raise exception 'AUTH_REQUIRED: Iniciá sesión para confirmar tu asistencia.' using errcode = '42501';
  end if;

  if p_status not in ('confirmed', 'pending', 'cancelled') then
    raise exception 'INVALID_RSVP_STATUS: Estado de RSVP inválido.' using errcode = '22023';
  end if;

  select e.status, e.max_capacity
    into v_event_status, v_max_capacity
  from public.events e
  where e.id = p_event_id;

  if v_event_status is null or v_event_status <> 'published' then
    raise exception 'EVENT_NOT_PUBLISHED: Este encuentro no está disponible para inscripciones.' using errcode = 'P0002';
  end if;

  select r.status
    into v_existing_status
  from public.event_rsvps r
  where r.event_id = p_event_id
    and r.attendee_user_id = v_caller;

  if v_existing_status = 'rejected' then
    raise exception 'RSVP_REJECTED: Tu inscripción para este encuentro fue rechazada.' using errcode = '42501';
  end if;

  if p_status = 'confirmed' and v_max_capacity is not null then
    if coalesce(v_existing_status, '') <> 'confirmed' then
      select count(*)::integer
        into v_current_confirmed
      from public.event_rsvps r
      where r.event_id = p_event_id and r.status = 'confirmed';

      if v_current_confirmed >= v_max_capacity then
        raise exception 'EVENT_AT_CAPACITY: El encuentro alcanzó su cupo máximo.' using errcode = 'P0001';
      end if;
    end if;
  end if;

  return query
  insert into public.event_rsvps (event_id, attendee_user_id, status)
  values (p_event_id, v_caller, p_status)
  on conflict (event_id, attendee_user_id) do update
    set status = excluded.status
  returning public.event_rsvps.id, public.event_rsvps.event_id, public.event_rsvps.status, public.event_rsvps.created_at;
end;
$$;

revoke all on function public.confirm_event_rsvp(uuid, text) from public, anon;
grant execute on function public.confirm_event_rsvp(uuid, text) to authenticated;
