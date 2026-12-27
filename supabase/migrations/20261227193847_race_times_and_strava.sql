-- An optional finish time with a race result. Like the rest of a result, only
-- the member themselves sees it.
alter table public.race_results add column seconds integer check (seconds between 1 and 359999);
alter table public.race_results add check (finished or seconds is null);
comment on column public.race_results.seconds is 'Their finish time, if they added it.';

-- The same as before, and now `results` can have "seconds" too.
create or replace function public.save_race_feedback(
  event uuid, event_stars integer, event_comment text, leads jsonb, results jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  -- Checks that they may rate it, and that ratings are still open.
  perform public.save_feedback(event, true, event_stars, null, event_comment, leads);
  if (select e.type from public.events e where e.id = event) <> 'race' then
    raise exception 'Only races have results.';
  end if;
  if exists (
    select 1 from jsonb_array_elements(coalesce(results, '[]')) p
    where p->>'option' is not null and not exists (
      select 1 from public.event_options o where o.id = (p->>'option')::uuid and o.event_id = event)
  ) then
    raise exception 'That category isn''t part of this race any more. Reload the page and try again.';
  end if;
  if exists (
    select 1 from jsonb_array_elements(coalesce(results, '[]')) p
    where (p->>'place')::integer not between 1 and 999
  ) then
    raise exception 'A place is a number from 1 to 999.';
  end if;
  if exists (
    select 1 from jsonb_array_elements(coalesce(results, '[]')) p
    where (p->>'seconds')::integer not between 1 and 359999
  ) then
    raise exception 'That time isn''t possible. Check the hours, minutes and seconds.';
  end if;
  delete from public.race_results where event_id = event and member_id = me;
  insert into public.race_results (event_id, member_id, option_id, finished, place, seconds)
  select event, me, (p->>'option')::uuid, coalesce((p->>'finished')::boolean, false),
    case when (p->>'finished')::boolean then (p->>'place')::integer end,
    case when (p->>'finished')::boolean then (p->>'seconds')::integer end
  from jsonb_array_elements(coalesce(results, '[]')) p;
end;
$$;

-- The same as before, and now your own list of results has times.
create or replace function public.member_badges(member uuid, as_others boolean default true)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with been as (
    select e.id, e.type, e.discipline_id, coalesce(e.camp_id, e.id) as counts_as, e.camp_id, e.series_id, e.title, e.starts_at
    from public.events e
    where e.canceled_at is null
      and public.event_end(e.starts_at, e.ends_at) < now()
      -- Replying, leading or being added by an admin isn't enough: they have to say so themselves.
      and exists (select 1 from public.attendance a
        where a.event_id = e.id and a.member_id = member and a.attended and a.added_by is null)
      and e.audience is distinct from 'admins'
  ),
  firsts as (
    select b.title, b.starts_at
    from been b
    where b.series_id is not null
      -- The first date of at least two.
      and exists (select 1 from public.events o
        where o.series_id = b.series_id and o.canceled_at is null and o.starts_at > b.starts_at)
      and not exists (select 1 from public.events o
        where o.series_id = b.series_id and o.canceled_at is null and o.starts_at < b.starts_at)
      -- Dates split off into their own series, or grouped mid-season, aren't a new start.
      and not exists (select 1 from public.events o
        where lower(o.title) = lower(b.title) and o.canceled_at is null
          and o.starts_at < b.starts_at and o.starts_at > b.starts_at - interval '60 days')
  ),
  -- How many events in each week, Monday to Sunday.
  weeks as (
    select count(distinct counts_as) as events
    from been group by date_trunc('week', starts_at at time zone 'America/Los_Angeles')
  ),
  results as (
    select b.title, b.starts_at, o.name as category, r.finished, r.place, r.seconds
    from been b
    join public.race_results r on r.event_id = b.id and r.member_id = member
    left join public.event_options o on o.id = r.option_id
  )
  select case when (select public.is_member()) then jsonb_build_object(
    'events', (select count(distinct counts_as) from been),
    'leads', (select count(*) from been b where exists (select 1 from public.pace_groups g where g.event_id = b.id and g.lead_id = member)),
    'sweeps', (select count(*) from been b where exists (select 1 from public.pace_groups g where g.event_id = b.id and g.sweep_id = member)),
    -- Of rides, runs, races and off-bike events, how many kinds.
    'kinds', (select count(distinct type) from been where type in ('ride', 'run', 'race', 'off_bike')),
    -- Of the 12 months, in any year.
    'months', (select count(distinct extract(month from starts_at at time zone 'America/Los_Angeles')) from been),
    'bestWeek', (select coalesce(max(events), 0) from weeks),
    'camps', (select count(distinct counts_as) from been where type = 'camp' or camp_id is not null),
    'bikepacking', (select count(*) from been b join public.disciplines d on d.id = b.discipline_id where d.name = 'Bikepacking'),
    -- Suggestions that are on the calendar, whether or not they've happened yet.
    'ideas', (select count(*) from public.event_suggestions s join public.events e on e.id = s.event_id
      where s.member_id = member and s.status = 'approved' and e.canceled_at is null
        and e.audience is distinct from 'admins'),
    'finishes', (select count(*) from results where finished),
    'podiums', (select count(*) from results where place <= 3),
    'wins', (select count(*) from results where place = 1),
    -- Which races they were stays between them and the app.
    'results', case when member = (select auth.uid()) and not as_others then
      (select coalesce(jsonb_agg(jsonb_build_object('title', r.title, 'startsAt', r.starts_at, 'category', r.category, 'finished', r.finished, 'place', r.place, 'seconds', r.seconds)
        order by r.starts_at desc, r.finished desc, r.place), '[]') from results r) else '[]' end,
    'firsts', coalesce((select jsonb_agg(jsonb_build_object('title', f.title, 'startsAt', f.starts_at) order by f.starts_at desc) from firsts f), '[]')
  ) end;
$$;

-- A link to the member's own Strava activity for an event. Apart from their
-- attendance, because admins can read that.
create table public.activity_links (
  event_id uuid not null references public.events (id) on delete cascade,
  member_id uuid not null default auth.uid() references public.members (id) on delete cascade,
  url text not null check (url ~ '^https://(www\.strava\.com/activities/[0-9]{1,20}|strava\.app\.link/[A-Za-z0-9]{1,40})$'),
  primary key (event_id, member_id)
);
create index activity_links_member_idx on public.activity_links (member_id);
comment on table public.activity_links is 'Private: only the member who added it can read it.';
alter table public.activity_links enable row level security;
revoke all on public.activity_links from anon, authenticated;
grant select, insert, update, delete on public.activity_links to authenticated;
create policy "Members keep their own activity links" on public.activity_links
  for all to authenticated
  using ((select public.is_member()) and member_id = (select auth.uid()))
  with check ((select public.is_member()) and member_id = (select auth.uid())
    and exists (select 1 from public.events e where e.id = event_id));
