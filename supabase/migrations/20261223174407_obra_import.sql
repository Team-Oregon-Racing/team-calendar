-- OBRA race calendar import.
--
-- In plain words:
-- * Once a day (or when an admin presses "Sync now") the site reads OBRA's
--   public schedule and hands it to obra_sync(), which adds new races and
--   updates the ones we already have, all in one step.
-- * If an admin edits a field that comes from OBRA (title, date, location,
--   discipline, website or organizer), that field is "pinned" and the sync
--   leaves it alone. admin_reset_obra() unpins it again.
-- * A race that disappears from OBRA's schedule is only flagged, never deleted.
-- * A race an admin deletes is remembered, so the next sync doesn't bring it back.
-- * If far too many races vanish at once, the sync refuses to run: OBRA's
--   page has probably changed or broken, and our events stay as they are.

-- ---------------------------------------------------------------------------
-- Tables and columns
-- ---------------------------------------------------------------------------

alter table public.events
  add column website_url text,
  -- What OBRA last said: title, start_date, end_date, location, discipline, website
  add column obra_values jsonb,
  -- When the sync last moved the event to another date ("Date changed" label)
  add column date_changed_at timestamptz,
  -- Hand-entered events an admin has said are not the same race as this one
  add column not_duplicate_of uuid[] not null default '{}',
  add constraint events_website_url_check check (website_url is null or website_url ~* '^https?://'),
  add constraint events_sync_flag_check check (sync_flag is null or sync_flag in ('dropped', 'kept'));

comment on column public.events.sync_flag is
  'dropped: no longer on OBRA''s schedule, an admin should look. kept: an admin chose to keep it.';

create table public.obra_sync_runs (
  id bigint generated always as identity primary key,
  ran_at timestamptz not null default now(),
  triggered_by text not null check (triggered_by in ('daily', 'admin')),
  ok boolean not null,
  listed integer not null default 0,
  added integer not null default 0,
  updated integer not null default 0,
  flagged integer not null default 0,
  error text
);

-- Imported races an admin deleted: not imported again unless brought back.
create table public.obra_skipped (
  obra_id integer primary key,
  title text not null,
  start_date date not null,
  created_at timestamptz not null default now()
);

alter table public.obra_sync_runs enable row level security;
alter table public.obra_skipped enable row level security;
revoke all on public.obra_sync_runs, public.obra_skipped from anon, authenticated;
grant select on public.obra_sync_runs to authenticated;
grant select, delete on public.obra_skipped to authenticated;

create policy "Admins can see sync runs"
  on public.obra_sync_runs for select to authenticated using (public.is_admin());
create policy "Admins can see skipped races"
  on public.obra_skipped for select to authenticated using (public.is_admin());
create policy "Admins can bring back skipped races"
  on public.obra_skipped for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Pinning, and remembering deletions
-- ---------------------------------------------------------------------------
-- The import functions below switch these off for their own changes with the
-- "app.obra_sync" setting; everyone else's changes count as an admin's.

create function public.pin_obra_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  tz constant text := 'America/Los_Angeles';
  pins text[] := new.pinned_fields;
begin
  if new.title is distinct from old.title then pins := pins || 'title'::text; end if;
  -- Adding a time doesn't count, only moving to another day.
  if (new.starts_at at time zone tz)::date <> (old.starts_at at time zone tz)::date
    or (coalesce(new.ends_at, new.starts_at) at time zone tz)::date
       <> (coalesce(old.ends_at, old.starts_at) at time zone tz)::date
  then pins := pins || 'date'::text; end if;
  if new.location_name is distinct from old.location_name or new.location_type <> old.location_type
  then pins := pins || 'location'::text; end if;
  if new.discipline_id is distinct from old.discipline_id
    or new.subdiscipline_id is distinct from old.subdiscipline_id
  then pins := pins || 'discipline'::text; end if;
  if new.website_url is distinct from old.website_url then pins := pins || 'website'::text; end if;
  if new.organizer_id is distinct from old.organizer_id then pins := pins || 'organizer'::text; end if;

  new.pinned_fields := array(select distinct p from unnest(pins) p order by p);
  return new;
end;
$$;

create trigger events_pin_obra_fields
  before update on public.events
  for each row
  when (old.source = 'obra' and new.source = 'obra'
        and coalesce(current_setting('app.obra_sync', true), '') <> 'on')
  execute function public.pin_obra_fields();

create function public.skip_deleted_obra_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.obra_skipped (obra_id, title, start_date)
  values (old.obra_id, old.title, (old.starts_at at time zone 'America/Los_Angeles')::date)
  on conflict (obra_id) do nothing;
  return old;
end;
$$;

create trigger events_skip_deleted_obra
  after delete on public.events
  for each row
  when (old.source = 'obra' and coalesce(current_setting('app.obra_sync', true), '') <> 'on')
  execute function public.skip_deleted_obra_event();

revoke execute on function public.pin_obra_fields() from public, anon, authenticated;
revoke execute on function public.skip_deleted_obra_event() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Applying OBRA's values to one event (used by the functions below only)
-- ---------------------------------------------------------------------------
-- Returns whether anything members can see changed.

create function public.obra_apply(p_event uuid, p_values jsonb, p_mark_date boolean)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  tz constant text := 'America/Los_Angeles';
  ev public.events;
  nxt public.events;
  old_start date;
  old_end date;
  new_start date := (p_values->>'start_date')::date;
  new_end date := (p_values->>'end_date')::date;
  start_time time;
  end_time time;
  disc public.disciplines;
  domain text;
begin
  select * into ev from public.events where id = p_event for update;
  nxt := ev;

  if not 'title' = any(ev.pinned_fields) then nxt.title := p_values->>'title'; end if;

  old_start := (ev.starts_at at time zone tz)::date;
  old_end := (coalesce(ev.ends_at, ev.starts_at) at time zone tz)::date;
  if not 'date' = any(ev.pinned_fields) and (old_start <> new_start or old_end <> new_end) then
    -- Move the days, keep any start and end time an admin added.
    start_time := (ev.starts_at at time zone tz)::time;
    end_time := (ev.ends_at at time zone tz)::time;
    nxt.starts_at := (new_start + start_time) at time zone tz;
    if new_end > new_start then
      nxt.ends_at := (new_end + coalesce(end_time, '23:59')) at time zone tz;
    elsif end_time is null or end_time = '23:59' or end_time <= start_time then
      nxt.ends_at := null;
    else
      nxt.ends_at := (new_start + end_time) at time zone tz;
    end if;
    if p_mark_date and greatest(old_end, new_end) >= (now() at time zone tz)::date then
      nxt.date_changed_at := now();
    end if;
  end if;

  if not 'location' = any(ev.pinned_fields) then nxt.location_name := p_values->>'location'; end if;

  if not 'discipline' = any(ev.pinned_fields) then
    select * into disc from public.disciplines
    where lower(obra_name) = lower(p_values->>'discipline') limit 1;
    if disc.parent_id is not null then
      nxt.discipline_id := disc.parent_id;
      nxt.subdiscipline_id := disc.id;
    elsif disc.id is not null then
      nxt.discipline_id := disc.id;
      nxt.subdiscipline_id := null;
    end if;
    -- A discipline we don't know leaves the event as it is; the OBRA page lists it.
  end if;

  if not 'website' = any(ev.pinned_fields) then nxt.website_url := p_values->>'website'; end if;

  -- Organizer: filled in once, when the website's domain is on an organizer.
  if ev.organizer_id is null and not 'organizer' = any(ev.pinned_fields) then
    domain := lower(substring(nxt.website_url from '^https?://(?:www\.)?([^/:?#]+)'));
    select id into nxt.organizer_id from public.organizers
    where domain is not null
      and lower(regexp_replace(website_domain, '^(https?://)?(www\.)?|/.*$', '', 'g')) = domain
    limit 1;
  end if;

  nxt.obra_values := p_values;
  if nxt is not distinct from ev then return false; end if;

  perform set_config('app.obra_sync', 'on', true);
  update public.events set
    title = nxt.title, starts_at = nxt.starts_at, ends_at = nxt.ends_at,
    location_name = nxt.location_name, discipline_id = nxt.discipline_id,
    subdiscipline_id = nxt.subdiscipline_id, website_url = nxt.website_url,
    organizer_id = nxt.organizer_id, date_changed_at = nxt.date_changed_at,
    obra_values = nxt.obra_values
  where id = p_event;
  perform set_config('app.obra_sync', 'off', true);

  nxt.obra_values := ev.obra_values;
  return nxt is distinct from ev;
end;
$$;

revoke execute on function public.obra_apply(uuid, jsonb, boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- The sync
-- ---------------------------------------------------------------------------
-- p_items: [{ "ids": [29344], "type": "race", "title", "start_date", "end_date",
--             "location", "discipline", "website" }]
-- "ids" has several entries when OBRA lists each day of one event separately.
-- p_years: the years the list covers; only events in them can be flagged.

create function public.obra_sync(p_items jsonb, p_years integer[], p_trigger text)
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
  ids integer[];
  found_id uuid;
  seen uuid[] := '{}';
  known integer;
  still_listed integer;
  n_added integer := 0;
  n_updated integer := 0;
  n_flagged integer := 0;
  first_day date;
  last_day date;
begin
  if not (public.is_admin() or coalesce((select auth.role()), '') = 'service_role') then
    raise exception 'Only admins can sync with OBRA.';
  end if;
  -- One sync at a time.
  perform pg_advisory_xact_lock(hashtext('obra_sync'));

  -- Safety: if most upcoming races have vanished, something is wrong at OBRA's end.
  select count(*), count(*) filter (where e.obra_id in (
    select x::integer from jsonb_array_elements(p_items) i, jsonb_array_elements_text(i->'ids') x
  ))
  into known, still_listed
  from public.events e
  where e.source = 'obra' and e.canceled_at is null and e.sync_flag is null
    and (e.starts_at at time zone tz)::date >= today
    and extract(year from e.starts_at at time zone tz) = any(p_years);
  if known >= 10 and still_listed * 2 < known then
    raise exception 'Only % of our % upcoming OBRA races are on OBRA''s schedule now. Nothing was changed, in case their page is broken.',
      still_listed, known;
  end if;

  for item in select * from jsonb_array_elements(p_items) loop
    ids := array(select x::integer from jsonb_array_elements_text(item->'ids') x);
    continue when exists (select 1 from public.obra_skipped s where s.obra_id = any(ids));

    vals := jsonb_build_object(
      'title', item->>'title', 'start_date', item->>'start_date', 'end_date', item->>'end_date',
      'location', item->>'location', 'discipline', item->>'discipline', 'website', item->>'website'
    );
    found_id := null;
    select id into found_id from public.events
    where obra_id = any(ids) and not id = any(seen)
    order by starts_at limit 1;

    if found_id is null then
      first_day := (item->>'start_date')::date;
      last_day := (item->>'end_date')::date;
      insert into public.events (type, title, starts_at, ends_at, source, obra_id)
      values (
        item->>'type', item->>'title', first_day::timestamp at time zone tz,
        case when last_day > first_day then (last_day + time '23:59') at time zone tz end,
        'obra', ids[1]
      )
      returning id into found_id;
      perform public.obra_apply(found_id, vals, false);
      n_added := n_added + 1;
    elsif public.obra_apply(found_id, vals, true) then
      n_updated := n_updated + 1;
    end if;
    seen := seen || found_id;
  end loop;

  -- Back on the schedule: clear the flag.
  update public.events set sync_flag = null
  where id = any(seen) and sync_flag is not null;

  -- Upcoming and no longer listed: flag for an admin, unless they chose to keep it.
  update public.events e set sync_flag = 'dropped'
  where e.source = 'obra' and e.sync_flag is null and e.canceled_at is null
    and not e.id = any(seen)
    and (e.starts_at at time zone tz)::date >= today
    and extract(year from e.starts_at at time zone tz) = any(p_years);
  get diagnostics n_flagged = row_count;

  insert into public.obra_sync_runs (triggered_by, ok, listed, added, updated, flagged)
  values (p_trigger, true, jsonb_array_length(p_items), n_added, n_updated, n_flagged);

  return jsonb_build_object('added', n_added, 'updated', n_updated, 'flagged', n_flagged);
end;
$$;

-- Records a sync that didn't work (the page couldn't be read, or it was refused).
create function public.obra_log_failure(p_trigger text, p_error text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (public.is_admin() or coalesce((select auth.role()), '') = 'service_role') then
    raise exception 'Only admins can sync with OBRA.';
  end if;
  insert into public.obra_sync_runs (triggered_by, ok, error) values (p_trigger, false, left(p_error, 500));
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin tools
-- ---------------------------------------------------------------------------

-- "Reset to OBRA default" for one field: unpin it and put OBRA's value back.
create function public.admin_reset_obra(p_event uuid, p_field text)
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
  select obra_values into vals from public.events where id = p_event and source = 'obra';
  if vals is null then
    raise exception 'That event is not from OBRA.';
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

-- A race entered by hand turns out to be the same as an imported one. Keeps
-- the hand-entered event with its details and replies, connects it to OBRA,
-- moves over replies made on the imported copy, and removes that copy.
create function public.admin_link_obra(p_manual uuid, p_obra uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  tz constant text := 'America/Los_Angeles';
  mine public.events;
  copy public.events;
  pins text[] := '{}';
begin
  if not public.is_admin() then
    raise exception 'Only admins can change events.';
  end if;
  select * into mine from public.events where id = p_manual and source = 'manual' for update;
  select * into copy from public.events where id = p_obra and source = 'obra' for update;
  if mine.id is null or copy.id is null then
    raise exception 'One of these events has changed. Reload the page and try again.';
  end if;
  if mine.type <> copy.type and exists (select 1 from public.rsvps where event_id = copy.id) then
    raise exception 'Members have already replied to the OBRA copy, and the two are different kinds of event. Make them the same kind first.';
  end if;

  -- Move replies, unless the member already replied to the one we keep.
  -- Categories and distances belong to the copy, so those choices are dropped.
  delete from public.rsvp_categories c using public.rsvps r
  where r.id = c.rsvp_id and r.event_id = copy.id;
  update public.rsvps r set event_id = mine.id, option_id = null, pace_group_id = null
  where r.event_id = copy.id
    and not exists (select 1 from public.rsvps o where o.event_id = mine.id and o.member_id = r.member_id);

  -- Whatever the admin typed differently stays.
  if mine.title <> copy.title then pins := pins || 'title'::text; end if;
  if (mine.starts_at at time zone tz)::date <> (copy.starts_at at time zone tz)::date
    or (coalesce(mine.ends_at, mine.starts_at) at time zone tz)::date
       <> (coalesce(copy.ends_at, copy.starts_at) at time zone tz)::date
  then pins := pins || 'date'::text; end if;
  if mine.location_type = 'virtual'
    or (mine.location_name is not null and mine.location_name is distinct from copy.location_name)
  then pins := pins || 'location'::text; end if;
  if mine.discipline_id is not null
    and (mine.discipline_id, mine.subdiscipline_id) is distinct from (copy.discipline_id, copy.subdiscipline_id)
  then pins := pins || 'discipline'::text; end if;
  if mine.website_url is not null and mine.website_url is distinct from copy.website_url
  then pins := pins || 'website'::text; end if;
  if mine.organizer_id is not null then pins := pins || 'organizer'::text; end if;

  perform set_config('app.obra_sync', 'on', true);
  delete from public.events where id = copy.id;
  update public.events set
    source = 'obra', obra_id = copy.obra_id, pinned_fields = pins, sync_flag = copy.sync_flag
  where id = mine.id;
  perform set_config('app.obra_sync', 'off', true);
  perform public.obra_apply(mine.id, copy.obra_values, false);
end;
$$;

revoke execute on function
  public.obra_sync(jsonb, integer[], text), public.obra_log_failure(text, text),
  public.admin_reset_obra(uuid, text), public.admin_link_obra(uuid, uuid)
  from public, anon;
grant execute on function public.obra_sync(jsonb, integer[], text), public.obra_log_failure(text, text)
  to authenticated, service_role;
grant execute on function public.admin_reset_obra(uuid, text), public.admin_link_obra(uuid, uuid)
  to authenticated;

-- ---------------------------------------------------------------------------
-- The admin event form also saves the website
-- ---------------------------------------------------------------------------
-- Same function as in the admin_save_event migration, plus website_url.

create or replace function public.admin_save_event(form jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  tz constant text := 'America/Los_Angeles';
  saved_id uuid := nullif(form->>'id', '')::uuid;
  start_date date := nullif(form->>'start_date', '')::date;
  end_date date := nullif(form->>'end_date', '')::date;
  start_time time := coalesce(nullif(form->>'start_time', '')::time, '00:00');
  end_time time := nullif(form->>'end_time', '')::time;
  starts timestamptz;
  ends timestamptz;
  organizer uuid := nullif(form->>'organizer_id', '')::uuid;
  new_organizer text := nullif(trim(form->>'new_organizer'), '');
  option_ids jsonb := '{}'::jsonb;
  item jsonb;
  item_id uuid;
  position integer;
begin
  if not public.is_admin() then
    raise exception 'Only admins can add or change events.';
  end if;
  if start_date is null then
    raise exception 'Choose the date the event starts.';
  end if;

  starts := (start_date + start_time) at time zone tz;
  if end_time is not null then
    ends := (coalesce(end_date, start_date) + end_time) at time zone tz;
  elsif end_date is not null and end_date > start_date then
    -- A multi-day event with no end time ends late on its last day.
    ends := (end_date + time '23:59') at time zone tz;
  end if;
  if ends is not null and ends <= starts then
    raise exception 'The end must be after the start.';
  end if;

  if new_organizer is not null then
    select id into organizer from public.organizers where lower(name) = lower(new_organizer);
    if organizer is null then
      insert into public.organizers (name) values (new_organizer) returning id into organizer;
    end if;
  end if;

  -- The event itself.
  if saved_id is null then
    insert into public.events (
      type, title, description, starts_at, ends_at, location_type, location_name, address, map_url,
      virtual_platform, join_url, organizer_id, discipline_id, subdiscipline_id, ride_type,
      registration_url, website_url, wtfnb_only, created_by
    ) values (
      form->>'type', trim(form->>'title'), coalesce(form->>'description', ''), starts, ends,
      coalesce(form->>'location_type', 'in_person'), nullif(trim(form->>'location_name'), ''),
      nullif(trim(form->>'address'), ''), nullif(trim(form->>'map_url'), ''),
      nullif(trim(form->>'virtual_platform'), ''), nullif(trim(form->>'join_url'), ''), organizer,
      nullif(form->>'discipline_id', '')::uuid, nullif(form->>'subdiscipline_id', '')::uuid,
      nullif(form->>'ride_type', ''), nullif(trim(form->>'registration_url'), ''),
      nullif(trim(form->>'website_url'), ''),
      coalesce((form->>'wtfnb_only')::boolean, false), (select auth.uid())
    )
    returning id into saved_id;
  else
    update public.events set
      type = form->>'type',
      title = trim(form->>'title'),
      description = coalesce(form->>'description', ''),
      starts_at = starts,
      ends_at = ends,
      location_type = coalesce(form->>'location_type', 'in_person'),
      location_name = nullif(trim(form->>'location_name'), ''),
      address = nullif(trim(form->>'address'), ''),
      map_url = nullif(trim(form->>'map_url'), ''),
      virtual_platform = nullif(trim(form->>'virtual_platform'), ''),
      join_url = nullif(trim(form->>'join_url'), ''),
      organizer_id = organizer,
      discipline_id = nullif(form->>'discipline_id', '')::uuid,
      subdiscipline_id = nullif(form->>'subdiscipline_id', '')::uuid,
      ride_type = nullif(form->>'ride_type', ''),
      registration_url = nullif(trim(form->>'registration_url'), ''),
      website_url = nullif(trim(form->>'website_url'), ''),
      wtfnb_only = coalesce((form->>'wtfnb_only')::boolean, false)
    where id = saved_id;
    if not found then
      raise exception 'That event no longer exists.';
    end if;
  end if;

  -- Remove what the form no longer lists.
  delete from public.event_links l
  where l.event_id = saved_id
    and l.id::text not in (select coalesce(x->>'id', '') from jsonb_array_elements(coalesce(form->'links', '[]')) x);
  delete from public.pace_groups g
  where g.event_id = saved_id
    and g.id::text not in (select coalesce(x->>'id', '') from jsonb_array_elements(coalesce(form->'pace_groups', '[]')) x);
  delete from public.event_options o
  where o.event_id = saved_id
    and o.id::text not in (select coalesce(x->>'id', '') from jsonb_array_elements(coalesce(form->'options', '[]')) x);

  -- Distances or categories, remembering each one's id by its form key.
  position := 0;
  for item in select * from jsonb_array_elements(coalesce(form->'options', '[]')) loop
    item_id := nullif(item->>'id', '')::uuid;
    if item_id is not null then
      update public.event_options set
        name = trim(item->>'name'),
        distance_km = nullif(item->>'distance_km', '')::numeric,
        womens_specific = coalesce((item->>'womens_specific')::boolean, false),
        event_day = nullif(item->>'event_day', '')::date,
        sort = position
      where id = item_id and event_options.event_id = saved_id;
    else
      insert into public.event_options (event_id, name, distance_km, womens_specific, event_day, sort)
      values (
        saved_id, trim(item->>'name'), nullif(item->>'distance_km', '')::numeric,
        coalesce((item->>'womens_specific')::boolean, false), nullif(item->>'event_day', '')::date, position
      )
      returning id into item_id;
    end if;
    option_ids := option_ids || jsonb_build_object(coalesce(item->>'key', item_id::text), item_id);
    position := position + 1;
  end loop;

  -- Pace groups. Assigning a lead or sweep signs them up (see the rsvps migration).
  position := 0;
  for item in select * from jsonb_array_elements(coalesce(form->'pace_groups', '[]')) loop
    item_id := nullif(item->>'id', '')::uuid;
    if item_id is not null then
      update public.pace_groups set
        option_id = (option_ids->>(item->>'option_key'))::uuid,
        name = trim(item->>'name'),
        speed_min_kph = nullif(item->>'speed_min_kph', '')::numeric,
        speed_max_kph = nullif(item->>'speed_max_kph', '')::numeric,
        description = coalesce(item->>'description', ''),
        lead_id = nullif(item->>'lead_id', '')::uuid,
        sweep_id = nullif(item->>'sweep_id', '')::uuid,
        sort = position
      where id = item_id and pace_groups.event_id = saved_id;
    else
      insert into public.pace_groups (
        event_id, option_id, name, speed_min_kph, speed_max_kph, description, lead_id, sweep_id, sort
      ) values (
        saved_id, (option_ids->>(item->>'option_key'))::uuid, trim(item->>'name'),
        nullif(item->>'speed_min_kph', '')::numeric, nullif(item->>'speed_max_kph', '')::numeric,
        coalesce(item->>'description', ''), nullif(item->>'lead_id', '')::uuid,
        nullif(item->>'sweep_id', '')::uuid, position
      );
    end if;
    position := position + 1;
  end loop;

  -- Links, for the event or for one distance (route links).
  position := 0;
  for item in select * from jsonb_array_elements(coalesce(form->'links', '[]')) loop
    item_id := nullif(item->>'id', '')::uuid;
    if item_id is not null then
      update public.event_links set
        option_id = (option_ids->>(item->>'option_key'))::uuid,
        kind = coalesce(nullif(item->>'kind', ''), 'other'),
        label = coalesce(trim(item->>'label'), ''),
        url = trim(item->>'url'),
        sort = position
      where id = item_id and event_links.event_id = saved_id;
    else
      insert into public.event_links (event_id, option_id, kind, label, url, sort)
      values (
        saved_id, (option_ids->>(item->>'option_key'))::uuid,
        coalesce(nullif(item->>'kind', ''), 'other'), coalesce(trim(item->>'label'), ''),
        trim(item->>'url'), position
      );
    end if;
    position := position + 1;
  end loop;

  return saved_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Websites of organizers already on the list, to match OBRA races to them
-- ---------------------------------------------------------------------------

update public.organizers set website_domain = 'mudslingerevents.com' where name = 'Mudslinger' and website_domain is null;
update public.organizers set website_domain = 'teamoregon.cc' where name = 'Team Oregon' and website_domain is null;
