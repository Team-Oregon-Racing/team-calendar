-- Badges: how many events someone has been to, the recurring events they were
-- at from the very first date, how often they led or swept, and how they did in races.

-- Race results -----------------------------------------------------------------

-- Whether someone finished a race and in what place, which they add when they
-- rate it: one for each category they raced, or one with no category.
create table public.race_results (
  event_id uuid not null references public.events (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  option_id uuid references public.event_options (id) on delete cascade,
  finished boolean not null,
  -- Empty if they don't know it, or didn't finish.
  place integer check (place between 1 and 999),
  check (finished or place is null),
  unique nulls not distinct (event_id, member_id, option_id)
);
create index race_results_member_idx on public.race_results (member_id);
create index race_results_option_idx on public.race_results (option_id);

alter table public.race_results enable row level security;
revoke all on public.race_results from anon, authenticated;
grant select on public.race_results to authenticated;
create policy "Members can see their own results" on public.race_results
  for select to authenticated using ((select public.is_member()) and member_id = (select auth.uid()));

-- Saves a rating of a race together with the member's results, replacing what
-- they said before. `results` is a list like
-- [{"option": "…" or null, "finished": true, "place": 3 or null}].
create function public.save_race_feedback(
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
  delete from public.race_results where event_id = event and member_id = me;
  insert into public.race_results (event_id, member_id, option_id, finished, place)
  select event, me, (p->>'option')::uuid, coalesce((p->>'finished')::boolean, false),
    case when (p->>'finished')::boolean then (p->>'place')::integer end
  from jsonb_array_elements(coalesce(results, '[]')) p;
end;
$$;

-- Someone with a result was there, the same as someone who rated it.
create or replace function public.attendance_keep_raters()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not new.attended and (
    exists (select 1 from public.event_ratings where event_id = new.event_id and member_id = new.member_id)
    or exists (select 1 from public.lead_ratings where event_id = new.event_id and member_id = new.member_id)
    or exists (select 1 from public.race_results where event_id = new.event_id and member_id = new.member_id)
  ) then
    raise exception 'You rated this event, so you were there.';
  end if;
  -- Once someone answers themselves, it's their answer.
  if tg_op = 'UPDATE' and new.member_id = auth.uid() then
    new.added_by := null;
  end if;
  return new;
end;
$$;

-- Badges -----------------------------------------------------------------------

-- Nothing is stored; it's worked out from replies, attendance, results, and who
-- led or swept, the same as "Who was there".

-- Everyone else can see these, except what would tell them about WTFNB+ only
-- or Admins only events. as_others: leave those out of your own too.
create function public.member_badges(member uuid, as_others boolean default true)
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
        or (not e.wtfnb_only and e.audience is distinct from 'admins'))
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
          or (not e.wtfnb_only and e.audience is distinct from 'admins'))),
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

revoke execute on function public.member_badges(uuid, boolean),
  public.save_race_feedback(uuid, integer, text, jsonb, jsonb) from public, anon;
grant execute on function public.member_badges(uuid, boolean),
  public.save_race_feedback(uuid, integer, text, jsonb, jsonb) to authenticated;
