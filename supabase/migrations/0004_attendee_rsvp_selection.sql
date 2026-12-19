-- MeritGate Migration 0004: Attendee Event Selection & RSVP Hardening
-- Idempotent migration ensuring `authenticated` attendees can read published events
-- and confirm/cancel their own RSVPs (`attendee_user_id = auth.uid()`),
-- without weakening `user_roles` or `door_checkins`.

-- 1. Explicit least-privilege table grants for authenticated attendees
grant select on table public.events to authenticated;
grant select on table public.attendees to authenticated;
grant select, insert, update on table public.event_rsvps to authenticated;

-- 2. Re-assert strict RLS policies on `public.event_rsvps`
alter table public.event_rsvps enable row level security;

drop policy if exists "Attendees manage own RSVPs" on public.event_rsvps;
drop policy if exists "Attendees select own RSVPs" on public.event_rsvps;
drop policy if exists "Attendees insert own RSVPs for published events" on public.event_rsvps;
drop policy if exists "Attendees update own RSVPs" on public.event_rsvps;

create policy "Attendees select own RSVPs"
  on public.event_rsvps for select
  to authenticated
  using (attendee_user_id = auth.uid());

create policy "Attendees insert own RSVPs for published events"
  on public.event_rsvps for insert
  to authenticated
  with check (
    attendee_user_id = auth.uid()
    and status in ('confirmed', 'cancelled')
    and exists (
      select 1 from public.events e
      where e.id = event_id and e.status = 'published'
    )
  );

create policy "Attendees update own RSVPs"
  on public.event_rsvps for update
  to authenticated
  using (attendee_user_id = auth.uid())
  with check (
    attendee_user_id = auth.uid()
    and status in ('confirmed', 'cancelled')
  );

-- 3. Atomic RSVP confirmation RPC with capacity and published-event verification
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
  v_already_confirmed boolean := false;
begin
  if v_caller is null then
    raise exception 'AUTH_REQUIRED: Iniciá sesión para confirmar tu asistencia.' using errcode = '42501';
  end if;

  if p_status not in ('confirmed', 'cancelled') then
    raise exception 'INVALID_RSVP_STATUS: Estado de RSVP inválido.' using errcode = '22023';
  end if;

  select e.status, e.max_capacity
    into v_event_status, v_max_capacity
  from public.events e
  where e.id = p_event_id;

  if v_event_status is null or v_event_status <> 'published' then
    raise exception 'EVENT_NOT_PUBLISHED: Este encuentro no está disponible para inscripciones.' using errcode = 'P0002';
  end if;

  if p_status = 'confirmed' and v_max_capacity is not null then
    select exists (
      select 1 from public.event_rsvps r
      where r.event_id = p_event_id
        and r.attendee_user_id = v_caller
        and r.status = 'confirmed'
    ) into v_already_confirmed;

    if not v_already_confirmed then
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
