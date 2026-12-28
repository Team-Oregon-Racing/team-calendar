-- "New" on an event now lasts for one session: it marks events added since the
-- member's last one, and they're no longer new the next time. A session ends
-- after an hour away. Before, it stayed for 14 days unless the event was opened.

-- Events added after new_since are new. It used to be the member's first visit.
alter table public.event_visits rename column first_at to new_since;
alter table public.event_visits add column last_active_at timestamptz not null default now();
update public.event_visits set
  new_since = greatest(new_since, upcoming_at, calendar_at),
  last_active_at = greatest(upcoming_at, calendar_at);

-- Notes that the member is using the app. After an hour away a new session
-- starts, and only what was added since the last one is new.
create function public.note_activity()
returns void
language sql
set search_path = ''
as $$
  update public.event_visits set
    new_since = case when last_active_at < now() - interval '1 hour' then last_active_at else new_since end,
    last_active_at = now()
  -- Once a minute is enough.
  where member_id = auth.uid() and last_active_at < now() - interval '1 minute';
$$;
revoke execute on function public.note_activity() from public, anon;
grant execute on function public.note_activity() to authenticated;

-- Runs with the member's own permissions, so it never names an event they can't see.
-- A page can ask before the new session is noted, so this works that out too.
create or replace function public.new_events()
returns setof uuid
language sql
stable
set search_path = ''
as $$
  select e.id
  from public.event_visits v
  join public.events e on e.created_at > greatest(
    case when v.last_active_at < now() - interval '1 hour' then v.last_active_at else v.new_since end,
    -- After a long time away, not everything.
    now() - interval '14 days')
  where v.member_id = auth.uid()
    and e.canceled_at is null
    and e.created_by is distinct from v.member_id
    and not exists (select 1 from public.event_opens o where o.member_id = v.member_id and o.event_id = e.id);
$$;
