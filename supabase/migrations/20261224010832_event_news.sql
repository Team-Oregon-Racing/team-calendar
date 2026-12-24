-- "New" on Upcoming and Calendar in the navigation: whether any events were
-- added since the member last looked. One plain marker, however many there are.

-- When each member last opened each page. Members only see their own.
create table public.event_visits (
  member_id uuid primary key default auth.uid() references public.members (id) on delete cascade,
  upcoming_at timestamptz not null default now(),
  calendar_at timestamptz not null default now()
);
alter table public.event_visits enable row level security;
create policy "Members can see their own visits" on public.event_visits
  for select to authenticated using (public.is_member() and member_id = (select auth.uid()));
create policy "Members can add their own visits" on public.event_visits
  for insert to authenticated with check (public.is_member() and member_id = (select auth.uid()));
create policy "Members can change their own visits" on public.event_visits
  for update to authenticated using (public.is_member() and member_id = (select auth.uid()))
  with check (member_id = (select auth.uid()));
revoke all on public.event_visits from anon;

-- Records that the member opened "upcoming" or "calendar". The first visit
-- counts for both, so a new member doesn't start with everything marked new.
create function public.mark_events_seen(page text)
returns void
language sql
set search_path = ''
as $$
  insert into public.event_visits (member_id) values (auth.uid())
  on conflict (member_id) do update set
    upcoming_at = case when page = 'upcoming' then now() else public.event_visits.upcoming_at end,
    calendar_at = case when page = 'calendar' then now() else public.event_visits.calendar_at end;
$$;

-- Runs with the member's own permissions, so an event they can't see (such as
-- admins only) never counts. Neither do events they added themselves.
-- upcoming_until is where the Upcoming page's list ends. Opening Calendar
-- clears both markers; opening Upcoming clears whatever that page lists.
create function public.event_news(upcoming_until timestamptz)
returns table (upcoming boolean, calendar boolean)
language sql
stable
set search_path = ''
as $$
  select
    coalesce(bool_or(e.starts_at < upcoming_until and e.created_at > greatest(v.upcoming_at, v.calendar_at)), false),
    coalesce(bool_or(e.starts_at >= upcoming_until or e.created_at > v.upcoming_at), false)
  from public.event_visits v
  join public.events e on e.created_at > v.calendar_at
  where v.member_id = auth.uid()
    and e.canceled_at is null
    and coalesce(e.ends_at, e.starts_at) >= now()
    and e.created_by is distinct from v.member_id;
$$;

revoke execute on function public.mark_events_seen(text), public.event_news(timestamptz) from public, anon;
grant execute on function public.mark_events_seen(text), public.event_news(timestamptz) to authenticated;
