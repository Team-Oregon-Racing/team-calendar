-- Races from WSBA, Washington's race calendar.
--
-- In plain words:
-- * Once a day (or when an admin presses "Sync now") the site reads WSBA's four
--   public Google calendars and hands the upcoming races to wsba_sync().
-- * It follows the same rules as OBRA's import: an admin's edits stay, a race
--   that disappears is only flagged, and one an admin deletes stays away.
-- * Members don't see these races unless they switch them on. Ones they're part
--   of always show.

-- ---------------------------------------------------------------------------
-- Where a race comes from
-- ---------------------------------------------------------------------------

alter table public.events
  add column wsba_key text unique,
  drop constraint events_source_check,
  drop constraint events_check3,
  add constraint events_source_check check (source in ('manual', 'obra', 'wsba')),
  add constraint events_source_id_check check (
    (source = 'manual') or (source = 'obra' and obra_id is not null) or (source = 'wsba' and wsba_key is not null));
comment on column public.events.wsba_key is
  'The race''s ID in WSBA''s calendar. For a weekly one, followed by "/" and the date it was listed for.';

alter table public.obra_sync_runs add column source text not null default 'obra' check (source in ('obra', 'wsba'));

-- Imported races an admin deleted, or that were clearly here already from OBRA:
-- not imported again unless an admin brings them back, and then left alone.
create table public.wsba_skipped (
  wsba_key text primary key,
  brought_back boolean not null default false,
  title text not null,
  start_date date not null,
  created_at timestamptz not null default now()
);
alter table public.wsba_skipped enable row level security;
revoke all on public.wsba_skipped from anon, authenticated;
grant select, update (brought_back) on public.wsba_skipped to authenticated;
create policy "Admins can see skipped WSBA races"
  on public.wsba_skipped for select to authenticated using (public.is_admin());
create policy "Admins can bring back skipped WSBA races"
  on public.wsba_skipped for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- An admin's changes to any imported race are kept.
drop trigger events_pin_obra_fields on public.events;
create trigger events_pin_obra_fields
  before update on public.events
  for each row
  when (old.source <> 'manual' and new.source = old.source
        and coalesce(current_setting('app.obra_sync', true), '') <> 'on')
  execute function public.pin_obra_fields();

create function public.skip_deleted_wsba_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.wsba_skipped (wsba_key, title, start_date)
  values (old.wsba_key, old.title, (old.starts_at at time zone 'America/Los_Angeles')::date)
  on conflict (wsba_key) do update set brought_back = false;
  return old;
end;
$$;
create trigger events_skip_deleted_wsba
  after delete on public.events
  for each row
  when (old.source = 'wsba' and coalesce(current_setting('app.obra_sync', true), '') <> 'on')
  execute function public.skip_deleted_wsba_event();
revoke execute on function public.skip_deleted_wsba_event() from public, anon, authenticated;

-- obra_apply() looks disciplines up by this name. WSBA has a calendar just for XC.
update public.disciplines set obra_name = 'XC' where name = 'XC' and obra_name is null;

-- ---------------------------------------------------------------------------
-- The sync
-- ---------------------------------------------------------------------------
-- p_items, upcoming races only: [{ "key", "series", "rule", "title", "start_date",
--   "end_date", "location", "discipline", "website" }]
-- "series" is set for each date of a weekly race, and is the same for all of them.

create function public.wsba_sync(p_items jsonb, p_trigger text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  tz constant text := 'America/Los_Angeles';
  today date := (now() at time zone 'America/Los_Angeles')::date;
  item jsonb;
  vals jsonb;
  found_id uuid;
  series uuid;
  first_day date;
  last_day date;
  seen uuid[] := '{}';
  known integer;
  still_listed integer;
  n_added integer := 0;
  n_updated integer := 0;
  n_flagged integer := 0;
begin
  if not (public.is_admin() or coalesce((select auth.role()), '') = 'service_role') then
    raise exception 'Only admins can sync with WSBA.';
  end if;
  perform pg_advisory_xact_lock(hashtext('wsba_sync'));

  -- Safety: if most upcoming races have vanished, something is wrong at WSBA's end.
  select count(*), count(*) filter (where e.wsba_key in (select i->>'key' from jsonb_array_elements(p_items) i))
  into known, still_listed
  from public.events e
  where e.source = 'wsba' and e.canceled_at is null and e.sync_flag is null
    and (e.starts_at at time zone tz)::date >= today;
  if known >= 10 and still_listed * 2 < known then
    raise exception 'Only % of our % upcoming WSBA races are on WSBA''s calendars now. Nothing was changed, in case something is broken.',
      still_listed, known;
  end if;

  for item in select * from jsonb_array_elements(p_items) loop
    continue when exists (select 1 from public.wsba_skipped s where s.wsba_key = item->>'key' and not s.brought_back);
    first_day := (item->>'start_date')::date;
    last_day := (item->>'end_date')::date;
    vals := jsonb_build_object(
      'title', item->>'title', 'start_date', item->>'start_date', 'end_date', item->>'end_date',
      'location', item->>'location', 'discipline', item->>'discipline', 'website', item->>'website'
    );

    select id into found_id from public.events where wsba_key = item->>'key';
    if found_id is null then
      series := null;
      if item->>'series' is not null then
        select s.id into series
        from public.event_series s join public.events e on e.series_id = s.id
        where left(e.wsba_key, length(item->>'series') + 1) = (item->>'series') || '/'
          and first_day between s.start_date and s.start_date + interval '1 year'
        limit 1;
        if series is null then
          insert into public.event_series (rrule, start_date, end_date, local_start_time)
          values (item->>'rule', first_day, first_day, '00:00') returning id into series;
        else
          update public.event_series s set end_date = greatest(s.end_date, first_day) where s.id = series;
        end if;
      end if;
      insert into public.events (type, title, starts_at, ends_at, times_tbd, source, wsba_key, series_id)
      values (
        'race', item->>'title', first_day::timestamp at time zone tz,
        case when last_day > first_day then (last_day + time '23:59') at time zone tz end,
        true, 'wsba', item->>'key', series
      )
      returning id into found_id;
      perform public.obra_apply(found_id, vals, false);
      n_added := n_added + 1;
    elsif public.obra_apply(found_id, vals, true) then
      n_updated := n_updated + 1;
    end if;
    seen := seen || found_id;
  end loop;

  update public.events set sync_flag = null
  where id = any(seen) and sync_flag is not null;

  update public.events e set sync_flag = 'dropped'
  where e.source = 'wsba' and e.sync_flag is null and e.canceled_at is null
    and not e.id = any(seen)
    and (e.starts_at at time zone tz)::date >= today;
  get diagnostics n_flagged = row_count;

  insert into public.obra_sync_runs (source, triggered_by, ok, listed, added, updated, flagged)
  values ('wsba', p_trigger, true, jsonb_array_length(p_items), n_added, n_updated, n_flagged);
  return jsonb_build_object('added', n_added, 'updated', n_updated, 'flagged', n_flagged);
end;
$$;

create function public.wsba_log_failure(p_trigger text, p_error text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (public.is_admin() or coalesce((select auth.role()), '') = 'service_role') then
    raise exception 'Only admins can sync with WSBA.';
  end if;
  insert into public.obra_sync_runs (source, triggered_by, ok, error) values ('wsba', p_trigger, false, left(p_error, 500));
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin tools
-- ---------------------------------------------------------------------------

-- "Reset to default" for one field, now for any imported race.
create or replace function public.admin_reset_obra(p_event uuid, p_field text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  vals jsonb;
begin
  if not public.is_admin() then
    raise exception 'Only admins can change events.';
  end if;
  select obra_values into vals from public.events where id = p_event and source <> 'manual';
  if vals is null then
    raise exception 'That event is not an imported race.';
  end if;

  perform set_config('app.obra_sync', 'on', true);
  update public.events set
    pinned_fields = array_remove(pinned_fields, p_field),
    location_type = case when p_field = 'location' then 'in_person' else location_type end,
    organizer_id = case when p_field = 'organizer' then null else organizer_id end
  where id = p_event;
  perform set_config('app.obra_sync', 'off', true);
  perform public.obra_apply(p_event, vals, false);
end;
$$;

-- A WSBA race is the same as one already here, from OBRA or entered by hand.
-- Keeps the other one, moves replies to it and removes WSBA's copy for good.
-- The sync does this by itself when the names clearly match.
create function public.admin_drop_wsba_copy(p_wsba uuid, p_other uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  copy public.events;
  other public.events;
begin
  if not (public.is_admin() or coalesce((select auth.role()), '') = 'service_role') then
    raise exception 'Only admins can change events.';
  end if;
  select * into copy from public.events where id = p_wsba and source = 'wsba' for update;
  select * into other from public.events where id = p_other and source <> 'wsba' for update;
  if copy.id is null or other.id is null then
    raise exception 'One of these events has changed. Reload the page and try again.';
  end if;
  if copy.type <> other.type and exists (select 1 from public.rsvps where event_id = copy.id) then
    raise exception 'Members have already replied to the WSBA copy, and the two are different kinds of event. Make them the same kind first.';
  end if;
  -- Categories belong to the copy, so those choices go with it.
  delete from public.rsvp_categories c using public.rsvps r
  where r.id = c.rsvp_id and r.event_id = copy.id;
  update public.rsvps r set event_id = other.id, option_id = null, pace_group_id = null
  where r.event_id = copy.id
    and not exists (select 1 from public.rsvps o where o.event_id = other.id and o.member_id = r.member_id);
  delete from public.events where id = copy.id;
end;
$$;

revoke execute on function public.wsba_sync(jsonb, text), public.wsba_log_failure(text, text),
  public.admin_drop_wsba_copy(uuid, uuid) from public, anon;
grant execute on function public.wsba_sync(jsonb, text), public.wsba_log_failure(text, text) to authenticated, service_role;
grant execute on function public.admin_drop_wsba_copy(uuid, uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Who wants to see them
-- ---------------------------------------------------------------------------

create table public.wsba_viewers (
  member_id uuid primary key default auth.uid() references public.members (id) on delete cascade,
  created_at timestamptz not null default now()
);
comment on table public.wsba_viewers is 'Members who switched WSBA races on. Everyone else only sees the ones they are part of.';
alter table public.wsba_viewers enable row level security;
revoke all on public.wsba_viewers from anon, authenticated;
grant select, insert, delete on public.wsba_viewers to authenticated;
create policy "Members keep their own WSBA choice"
  on public.wsba_viewers for all to authenticated
  using (member_id = (select auth.uid()) and (select public.is_member()))
  with check (member_id = (select auth.uid()) and (select public.is_member()));

-- Lists, "New" badges and calendar apps all ask this what to leave out.
create or replace function public.hidden_from(who uuid)
returns table (event_id uuid, how text)
language sql
stable
set search_path = ''
as $$
  -- What they hid themselves comes first: "wsba" is last in the alphabet.
  select x.id, min(x.how) from (
    select e.id, case when h.event_id = e.id then 'event' when h.series_id = e.series_id then 'series' else 'camp' end as how
    from public.hidden_events h
    join public.events e on e.id = h.event_id or e.series_id = h.series_id or e.camp_id = h.event_id
    where h.member_id = who
      and not public.takes_part(e.id, who)
      and (h.event_id is distinct from e.camp_id or not public.takes_part(e.camp_id, who))
    union all
    select e.id, 'wsba'
    from public.events e
    where e.source = 'wsba'
      and not exists (select 1 from public.wsba_viewers v where v.member_id = who)
      and not public.takes_part(e.id, who)
      and not exists (select 1 from public.attendance a where a.event_id = e.id and a.member_id = who and a.attended)
  ) x
  group by x.id;
$$;

-- ---------------------------------------------------------------------------
-- Reports: the same as before, without WSBA races nobody went to
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.participation(from_day date, to_day date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'Only admins can do this.' using errcode = '42501';
  end if;
  return (
    with over as (
      select e.*, (e.starts_at at time zone 'America/Los_Angeles')::date as day
      from public.events e
      where e.canceled_at is null
        and public.event_end(e.starts_at, e.ends_at) < now()
        and e.audience is distinct from 'admins'
    ),
    -- What the report lists. A camp stands for everything on its schedule.
    listed as (
      select * from over where camp_id is null and day between from_day and to_day
    ),
    parts as (
      select o.id, l.id as listed_id from over o join listed l on l.id = coalesce(o.camp_id, o.id)
    ),
    anyone as (
      select p.id, p.listed_id, r.member_id from parts p join public.rsvps r on r.event_id = p.id
      union select p.id, p.listed_id, a.member_id from parts p join public.attendance a on a.event_id = p.id
      union select p.id, p.listed_id, g.lead_id from parts p join public.pace_groups g on g.event_id = p.id where g.lead_id is not null
      union select p.id, p.listed_id, g.sweep_id from parts p join public.pace_groups g on g.event_id = p.id where g.sweep_id is not null
    ),
    roles as (
      select x.*, a.attended, r.response, r.racing, r.volunteering, r.spectating,
        exists (select 1 from public.pace_groups g where g.event_id = x.id and g.lead_id = x.member_id) as led,
        exists (select 1 from public.pace_groups g where g.event_id = x.id and g.sweep_id = x.member_id) as swept,
        (select count(*) from public.race_results s where s.event_id = x.id and s.member_id = x.member_id) as results,
        (select count(*) from public.race_results s where s.event_id = x.id and s.member_id = x.member_id and s.place <= 3) as podiums
      from anyone x
      left join public.attendance a on a.event_id = x.id and a.member_id = x.member_id
      left join public.rsvps r on r.event_id = x.id and r.member_id = x.member_id
    ),
    came as (
      select listed_id, member_id,
        bool_or(coalesce(attended, false)) as confirmed,
        bool_or(coalesce(racing, false) or results > 0) as racing,
        bool_or(coalesce(volunteering, false)) as volunteering,
        bool_or(coalesce(spectating, false)) as spectating,
        count(*) filter (where led) as led,
        count(*) filter (where swept) as swept,
        sum(podiums) as podiums
      from roles
      where coalesce(attended,
        response in ('going', 'registered') or ((led or swept) and response is distinct from 'not_going'))
      group by listed_id, member_id
    ),
    -- Everyone who was a member at some point in these dates, or took part.
    team as (
      select m.id, m.full_name, m.wtfnb from public.members m
      where ((m.created_at at time zone 'America/Los_Angeles')::date <= to_day
          and (m.removed_at is null or (m.removed_at at time zone 'America/Los_Angeles')::date >= from_day))
        or exists (select 1 from came c where c.member_id = m.id)
    )
    select jsonb_build_object(
      'events', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', l.id, 'title', l.title, 'day', l.day, 'type', l.type, 'wtfnbOnly', l.wtfnb_only,
          'discipline', d.name, 'organizer', o.name, 'team', coalesce(o.is_team, false),
          'people', coalesce((
            select jsonb_agg(jsonb_build_object(
              'id', c.member_id, 'confirmed', c.confirmed, 'racing', c.racing, 'volunteering', c.volunteering,
              'spectating', c.spectating, 'led', c.led, 'swept', c.swept, 'podiums', c.podiums))
            from came c where c.listed_id = l.id), '[]')
        ) order by l.starts_at, l.title)
        from listed l
        left join public.disciplines d on d.id = l.discipline_id
        left join public.organizers o on o.id = l.organizer_id
        -- Washington's races count only when someone from the team went.
        where l.source <> 'wsba' or exists (select 1 from came c where c.listed_id = l.id)
      ), '[]'),
      'members', coalesce((
        select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.full_name, 'wtfnb', m.wtfnb) order by m.full_name)
        from team m
        where exists (select 1 from came c where c.member_id = m.id)
      ), '[]'),
      'teamSize', (select count(*) from team),
      'wtfnbSize', (select count(*) from team where wtfnb)
    )
  );
end;
$function$;
