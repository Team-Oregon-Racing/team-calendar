-- WTFNB+ only events now count in the achievements everyone sees, so people who
-- mostly go to those don't look less active than they are. Day one names them too.
-- Admins only events stay left out.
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
      and (
        exists (select 1 from public.rsvps r
          where r.event_id = e.id and r.member_id = member and r.response in ('going', 'registered'))
        or exists (select 1 from public.pace_groups g where g.event_id = e.id and member in (g.lead_id, g.sweep_id))
        or exists (select 1 from public.attendance a where a.event_id = e.id and a.member_id = member and a.attended)
      )
      and not exists (select 1 from public.attendance a where a.event_id = e.id and a.member_id = member and not a.attended)
      and ((member = (select auth.uid()) and not as_others)
        or e.audience is distinct from 'admins')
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
    select b.title, b.starts_at, o.name as category, r.finished, r.place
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
        and ((member = (select auth.uid()) and not as_others)
          or e.audience is distinct from 'admins')),
    'finishes', (select count(*) from results where finished),
    'podiums', (select count(*) from results where place <= 3),
    'wins', (select count(*) from results where place = 1),
    -- Which races they were stays between them and the app.
    'results', case when member = (select auth.uid()) and not as_others then
      (select coalesce(jsonb_agg(jsonb_build_object('title', r.title, 'startsAt', r.starts_at, 'category', r.category, 'finished', r.finished, 'place', r.place)
        order by r.starts_at desc, r.finished desc, r.place), '[]') from results r) else '[]' end,
    'firsts', coalesce((select jsonb_agg(jsonb_build_object('title', f.title, 'startsAt', f.starts_at) order by f.starts_at desc) from firsts f), '[]')
  ) end;
$$;
