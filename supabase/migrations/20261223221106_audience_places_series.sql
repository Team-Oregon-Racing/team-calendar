-- Who an event is open to, where a ride goes and ends, and recurring events.

-- 1. Who it's open to. This only tells members what to expect: people outside
--    the team still can't sign in or reply. Empty means nobody has said.
alter table public.events
  add column audience text check (audience in ('team', 'community')),
  -- 2. Ride details, all optional. location_name and address are where riders
  --    meet and roll out; starts_at is when they meet.
  add column ride_area text,
  add column rollout_time time,
  add column end_name text,
  add column end_address text;

comment on column public.events.audience is
  'Who can come: team (Team Oregon only) or community. Empty when not set.';
comment on column public.events.ride_area is
  'Where the ride goes, when that differs from where it meets, such as Forest Park.';
comment on column public.events.rollout_time is
  'Oregon clock time the ride leaves. starts_at is the meeting time.';
comment on column public.events.end_name is 'Where it ends, if somewhere else, such as a cafe.';

-- 3. The save function from the community_types migration, plus the new fields.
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
      community_type, registration_url, website_url, wtfnb_only, created_by,
      audience, ride_area, rollout_time, end_name, end_address
    ) values (
      form->>'type', trim(form->>'title'), coalesce(form->>'description', ''), starts, ends,
      coalesce(form->>'location_type', 'in_person'), nullif(trim(form->>'location_name'), ''),
      nullif(trim(form->>'address'), ''), nullif(trim(form->>'map_url'), ''),
      nullif(trim(form->>'virtual_platform'), ''), nullif(trim(form->>'join_url'), ''), organizer,
      nullif(form->>'discipline_id', '')::uuid, nullif(form->>'subdiscipline_id', '')::uuid,
      nullif(form->>'ride_type', ''), nullif(form->>'community_type', ''),
      nullif(trim(form->>'registration_url'), ''),
      nullif(trim(form->>'website_url'), ''),
      coalesce((form->>'wtfnb_only')::boolean, false), (select auth.uid()),
      nullif(form->>'audience', ''), nullif(trim(form->>'ride_area'), ''),
      nullif(form->>'rollout_time', '')::time, nullif(trim(form->>'end_name'), ''),
      nullif(trim(form->>'end_address'), '')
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
      community_type = nullif(form->>'community_type', ''),
      registration_url = nullif(trim(form->>'registration_url'), ''),
      website_url = nullif(trim(form->>'website_url'), ''),
      wtfnb_only = coalesce((form->>'wtfnb_only')::boolean, false),
      audience = nullif(form->>'audience', ''),
      ride_area = nullif(trim(form->>'ride_area'), ''),
      rollout_time = nullif(form->>'rollout_time', '')::time,
      end_name = nullif(trim(form->>'end_name'), ''),
      end_address = nullif(trim(form->>'end_address'), '')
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

-- 4. The calendar feed from the calendar_feed migration, plus the new fields.
create or replace function public.calendar_feed(p_token text, p_only_mine boolean)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select m.id, m.units
    from public.member_secrets s
    join public.members m on m.id = s.member_id
    where s.ical_token = p_token
      and m.removed_at is null
  ),
  feed_events as (
    select e.*
    from public.events e, me
    -- From 30 days ago (so a calendar app doesn't drop rides the member
    -- just did) to 12 months ahead, as the plan sets out.
    where coalesce(e.ends_at, e.starts_at) >= now() - interval '30 days'
      and e.starts_at < now() + interval '12 months'
      and (
        not p_only_mine
        or exists (
          select 1 from public.rsvps r
          where r.event_id = e.id and r.member_id = me.id and r.response <> 'not_going'
        )
        or exists (
          select 1 from public.pace_groups g
          where g.event_id = e.id and (g.lead_id = me.id or g.sweep_id = me.id)
        )
      )
  )
  select jsonb_build_object(
    'units', me.units,
    'events', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', e.id,
          'type', e.type,
          'title', e.title,
          'description', e.description,
          'starts_at', e.starts_at,
          'ends_at', e.ends_at,
          'location_type', e.location_type,
          'location_name', e.location_name,
          'address', e.address,
          'map_url', e.map_url,
          'ride_area', e.ride_area,
          'rollout_time', e.rollout_time,
          'end_name', e.end_name,
          'end_address', e.end_address,
          'virtual_platform', e.virtual_platform,
          'join_url', e.join_url,
          'registration_url', e.registration_url,
          'canceled', e.canceled_at is not null,
          'updated_at', e.updated_at,
          'options', coalesce((
            select jsonb_agg(
              jsonb_build_object('name', o.name, 'distance_km', o.distance_km)
              order by o.sort, o.name
            )
            from public.event_options o
            where o.event_id = e.id
          ), '[]'::jsonb)
        )
        order by e.starts_at
      )
      from feed_events e
    ), '[]'::jsonb)
  )
  from me;
$$;

-- 5. Saving several dates of a recurring event in one step, all or nothing.
--
-- forms:  a list of admin_save_event forms, one per date. The first is the
--         one the admin was editing; its id is returned.
-- series: null to leave each event's series as it is; {"id": uuid} to add the
--         events to that series; or {"rrule", "start_date", "end_date",
--         "start_time"} to make a new series for them.
-- Like admin_save_event, it runs with the admin's own rights.
create function public.admin_save_events(forms jsonb, series jsonb default null)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  form jsonb;
  saved uuid;
  first_saved uuid;
  the_series uuid := nullif(series->>'id', '')::uuid;
begin
  if not public.is_admin() then
    raise exception 'Only admins can add or change events.';
  end if;
  if jsonb_typeof(forms) is distinct from 'array' or jsonb_array_length(forms) = 0 then
    raise exception 'There are no dates to save.';
  end if;
  if jsonb_array_length(forms) > 160 then
    raise exception 'That is more than 160 dates. Choose an earlier last date.';
  end if;

  if series is not null and the_series is null then
    insert into public.event_series (rrule, start_date, end_date, local_start_time, created_by)
    values (
      nullif(series->>'rrule', ''), (series->>'start_date')::date, (series->>'end_date')::date,
      coalesce(nullif(series->>'start_time', '')::time, '00:00'), (select auth.uid())
    )
    returning id into the_series;
  end if;

  for form in select * from jsonb_array_elements(forms) loop
    saved := public.admin_save_event(form);
    first_saved := coalesce(first_saved, saved);
    if the_series is not null then
      update public.events set series_id = the_series where id = saved;
    end if;
  end loop;
  return first_saved;
end;
$$;

comment on function public.admin_save_events(jsonb, jsonb) is
  'Saves several dates of a recurring event in one step. Admins only.';
revoke execute on function public.admin_save_events(jsonb, jsonb) from public, anon;
grant execute on function public.admin_save_events(jsonb, jsonb) to authenticated;
