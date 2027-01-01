-- A message at the top of the app when an event the member is part of is
-- canceled. It stays until they dismiss it. Canceled again later, they hear again.

create table public.canceled_dismissals (
  member_id uuid not null default auth.uid() references public.members (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  dismissed_at timestamptz not null default now(),
  primary key (member_id, event_id)
);
create index canceled_dismissals_event_idx on public.canceled_dismissals (event_id);

-- Only the functions here use it.
alter table public.canceled_dismissals enable row level security;
revoke all on public.canceled_dismissals from anon, authenticated;

-- The member's canceled events that they haven't dismissed, soonest first, until each would have been over.
create function public.my_canceled_notices()
returns table (event_id uuid, series_id uuid, title text, starts_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.series_id, e.title, e.starts_at
  from public.events e
  left join public.canceled_dismissals d on d.event_id = e.id and d.member_id = auth.uid()
  where public.is_member()
    and e.canceled_at is not null
    and public.event_end(e.starts_at, e.ends_at) > now()
    and (e.audience is distinct from 'admins' or public.is_admin())
    and public.takes_part(e.id, auth.uid())
    and (d.dismissed_at is null or d.dismissed_at < e.canceled_at)
  order by e.starts_at, e.title;
$$;
revoke execute on function public.my_canceled_notices() from public, anon;
grant execute on function public.my_canceled_notices() to authenticated;

create function public.dismiss_canceled(events uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.canceled_dismissals (member_id, event_id, dismissed_at)
  select auth.uid(), e.id, greatest(now(), e.canceled_at)
  from public.events e
  where e.id = any (events) and e.canceled_at is not null and public.is_member()
    and public.takes_part(e.id, auth.uid())
  on conflict (member_id, event_id) do update set dismissed_at = excluded.dismissed_at;
$$;
revoke execute on function public.dismiss_canceled(uuid[]) from public, anon;
grant execute on function public.dismiss_canceled(uuid[]) to authenticated;

-- Whoever canceled it knows already.
create function public.note_own_cancellation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.canceled_dismissals (member_id, event_id, dismissed_at)
  select m.id, new.id, greatest(now(), new.canceled_at) from public.members m where m.id = auth.uid()
  on conflict (member_id, event_id) do update set dismissed_at = excluded.dismissed_at;
  return null;
end;
$$;
revoke execute on function public.note_own_cancellation() from public, anon, authenticated;

create trigger events_note_own_cancellation
  after update of canceled_at on public.events
  for each row when (new.canceled_at is not null and new.canceled_at is distinct from old.canceled_at)
  execute function public.note_own_cancellation();
