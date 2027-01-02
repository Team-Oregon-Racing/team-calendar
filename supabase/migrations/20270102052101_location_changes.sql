-- A new location or route counts as news for two weeks, like a new date:
-- "New location · was The fountain" and "New route".

alter table public.events
  add column place_changed_at timestamptz,
  add column old_place text,
  add column old_address text,
  add column route_changed_at timestamptz,
  add column old_route text[];
comment on column public.events.old_place is 'Where it was before place_changed_at. Null when that was still to be decided.';
comment on column public.events.old_route is 'Its route links, and where the ride goes, before route_changed_at.';

-- ---------------------------------------------------------------------------
-- Location

create function public.note_new_place()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  -- What the event says first: the place's name, else its address, or the platform.
  was text := case when old.location_type = 'virtual' then coalesce(old.virtual_platform, 'Virtual')
    else coalesce(old.location_name, old.address) end;
  now_at text := case when new.location_type = 'virtual' then coalesce(new.virtual_platform, 'Virtual')
    else coalesce(new.location_name, new.address) end;
  was_address text := case when old.location_type = 'in_person' then old.address end;
  now_address text := case when new.location_type = 'in_person' then new.address end;
begin
  -- Still being set up, or already over: nobody needs telling.
  if old.created_at > now() - interval '1 hour' or old.starts_at < now() then
    return new;
  end if;
  if now_at is null then
    -- Back to being decided: there's no new place to point out.
    new.place_changed_at := null;
    new.old_place := null;
    new.old_address := null;
    return new;
  end if;
  -- Another name for the same address, or an address added to the same name, isn't a move.
  if lower(trim(was_address)) = lower(trim(now_address))
    or (lower(trim(was)) = lower(trim(now_at)) and (was_address is null or now_address is null)) then
    return new;
  end if;
  -- Moved twice within two weeks: keep the place people first saw.
  if old.place_changed_at is null or old.place_changed_at <= now() - interval '14 days' then
    new.old_place := was;
    new.old_address := was_address;
  end if;
  new.place_changed_at := now();
  if lower(trim(new.old_place)) = lower(trim(now_at))
    and lower(trim(new.old_address)) is not distinct from lower(trim(now_address)) then
    -- Back to where it was.
    new.place_changed_at := null;
    new.old_place := null;
    new.old_address := null;
  end if;
  return new;
end;
$$;

create trigger events_note_new_place
  before update of location_type, location_name, address, virtual_platform on public.events
  for each row when (
    (old.location_type, old.location_name, old.address, old.virtual_platform)
    is distinct from (new.location_type, new.location_name, new.address, new.virtual_platform))
  execute function public.note_new_place();

-- ---------------------------------------------------------------------------
-- Route

-- An event's route links: those under a distance, and any to Strava or Ride with GPS.
-- What follows a "?" doesn't change where a route goes.
create function public.route_links(event uuid)
returns text[]
language sql
stable
set search_path = ''
as $$
  select coalesce(array_agg(distinct link order by link), '{}')
  from (
    select regexp_replace(trim(l.url), '/*([?#].*)?$', '') as link
    from public.event_links l
    where l.event_id = event
      and (l.option_id is not null or l.kind in ('strava', 'ridewithgps')
        or l.url ~* '^https?://([^/]+[.])?(strava[.]com|strava[.]app[.]link|ridewithgps[.]com)(/|$)')
  ) links;
$$;

-- Called after saving a ride or run. Only a link or area that replaced another counts:
-- adding a first one, or taking one away, isn't a new route.
create function public.note_new_route(event uuid, old_links text[], old_area text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  e public.events;
  new_links text[] := public.route_links(event);
  was text[];
  now_goes text[];
  lately boolean;
begin
  select * into e from public.events where id = event;
  if e.type not in ('ride', 'run') or e.created_at > now() - interval '1 hour' or e.starts_at < now() then
    return;
  end if;
  if not (
    (not old_links <@ new_links and not new_links <@ old_links)
    or coalesce(lower(trim(old_area)) <> lower(trim(e.ride_area)), false)
  ) then
    return;
  end if;
  lately := coalesce(e.route_changed_at > now() - interval '14 days', false);
  was := case when lately then e.old_route else old_links || coalesce(lower(trim(old_area)), '') end;
  now_goes := new_links || coalesce(lower(trim(e.ride_area)), '');
  update public.events set
    -- Back to how it was isn't news.
    route_changed_at = case when was = now_goes then null else now() end,
    old_route = case when was = now_goes then null else was end
  where id = event;
end;
$$;

-- As before, and notes a new route.
CREATE OR REPLACE FUNCTION public.admin_save_event(form jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
  old_links text[];
  old_area text;
  item jsonb;
  item_id uuid;
  position integer;
  is_ride boolean := form->>'type' in ('ride', 'run');
  ride_vibe text := case when form->>'type' in ('ride', 'run') then nullif(form->>'vibe', '') end;
  is_no_drop boolean := form->>'type' in ('ride', 'run') and coalesce((form->>'no_drop')::boolean, false);
  cafe boolean := (form->>'cafe_stop')::boolean;
  -- Only track runs, and not social ones.
  is_workout boolean := form->>'type' = 'run' and coalesce(form->>'vibe', '') <> 'social'
    and coalesce(form->>'run_type', 'track') = 'track';
begin
  if not (public.is_admin() or public.is_event_manager()) then
    raise exception 'Only admins and event managers can add or change events.';
  end if;
  if saved_id is not null and not public.can_manage_event(saved_id) then
    raise exception 'Event managers can change Team Oregon events, and others they added.';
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

  if not public.is_admin() and form->>'audience' = 'admins' then
    raise exception 'Only admins can add admin only events.';
  end if;
  if new_organizer is not null then
    select id into organizer from public.organizers where lower(name) = lower(new_organizer);
    if organizer is null then
      insert into public.organizers (name) values (new_organizer) returning id into organizer;
    end if;
  end if;

  if saved_id is not null and not public.is_admin() and not public.manager_event(
    organizer, null, (select created_by from public.events where id = saved_id)) then
    raise exception 'Only admins can give a Team Oregon event to another organizer.';
  end if;

  if saved_id is not null then
    old_links := public.route_links(saved_id);
    select ride_area into old_area from public.events where id = saved_id;
  end if;

  -- The event itself.
  if saved_id is null then
    insert into public.events (
      type, title, description, starts_at, ends_at, location_type, location_name, address, map_url,
      virtual_platform, join_url, organizer_id, discipline_id, subdiscipline_id, vibe,
      community_type, registration_url, website_url, wtfnb_only, created_by,
      audience, ride_area, rollout_time, end_name, end_address, times_tbd, camp_id,
      cafe_stop, cafe_name, cafe_address, no_drop, run_type, no_leads, run_workout
    ) values (
      form->>'type', trim(form->>'title'), coalesce(form->>'description', ''), starts, ends,
      coalesce(form->>'location_type', 'in_person'), nullif(trim(form->>'location_name'), ''),
      nullif(trim(form->>'address'), ''), nullif(trim(form->>'map_url'), ''),
      nullif(trim(form->>'virtual_platform'), ''), nullif(trim(form->>'join_url'), ''), organizer,
      nullif(form->>'discipline_id', '')::uuid, nullif(form->>'subdiscipline_id', '')::uuid,
      ride_vibe, nullif(form->>'community_type', ''),
      nullif(trim(form->>'registration_url'), ''),
      nullif(trim(form->>'website_url'), ''),
      coalesce((form->>'wtfnb_only')::boolean, false), (select auth.uid()),
      nullif(form->>'audience', ''), nullif(trim(form->>'ride_area'), ''),
      nullif(form->>'rollout_time', '')::time, nullif(trim(form->>'end_name'), ''),
      nullif(trim(form->>'end_address'), ''), coalesce((form->>'times_tbd')::boolean, false),
      nullif(form->>'camp_id', '')::uuid,
      coalesce(cafe, false),
      case when cafe then nullif(trim(form->>'cafe_name'), '') end,
      case when cafe then nullif(trim(form->>'cafe_address'), '') end,
      is_no_drop,
      case when form->>'type' = 'run' then nullif(form->>'run_type', '') end,
      is_ride and coalesce((form->>'no_leads')::boolean, false),
      is_workout and coalesce((form->>'run_workout')::boolean, false)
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
      vibe = ride_vibe,
      no_drop = is_no_drop,
      -- Left alone when the form doesn't mention it.
      no_leads = is_ride and coalesce((form->>'no_leads')::boolean, no_leads),
      run_workout = is_workout and coalesce((form->>'run_workout')::boolean, run_workout),
      -- Left alone when the form doesn't mention it, unless it's no longer a run.
      run_type = case
        when form->>'type' <> 'run' then null
        when form ? 'run_type' then nullif(form->>'run_type', '')
        else run_type end,
      community_type = nullif(form->>'community_type', ''),
      registration_url = nullif(trim(form->>'registration_url'), ''),
      website_url = nullif(trim(form->>'website_url'), ''),
      wtfnb_only = coalesce((form->>'wtfnb_only')::boolean, false),
      audience = nullif(form->>'audience', ''),
      ride_area = nullif(trim(form->>'ride_area'), ''),
      rollout_time = nullif(form->>'rollout_time', '')::time,
      end_name = nullif(trim(form->>'end_name'), ''),
      end_address = nullif(trim(form->>'end_address'), ''),
      times_tbd = coalesce((form->>'times_tbd')::boolean, false),
      -- Left alone when the form doesn't mention it.
      camp_id = case when form ? 'camp_id' then nullif(form->>'camp_id', '')::uuid else camp_id end,
      cafe_stop = is_ride and coalesce(cafe, cafe_stop),
      cafe_name = case
        when not is_ride or not coalesce(cafe, cafe_stop) then null
        when form ? 'cafe_name' then nullif(trim(form->>'cafe_name'), '')
        else cafe_name end,
      cafe_address = case
        when not is_ride or not coalesce(cafe, cafe_stop) then null
        when form ? 'cafe_address' then nullif(trim(form->>'cafe_address'), '')
        else cafe_address end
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
  -- What's staying on the event lets go of a distance that's being removed, or it would go with it.
  update public.pace_groups g set option_id = null
  where g.event_id = saved_id and g.option_id::text not in
    (select coalesce(x->>'id', '') from jsonb_array_elements(coalesce(form->'options', '[]')) x);
  update public.event_links l set option_id = null
  where l.event_id = saved_id and l.option_id::text not in
    (select coalesce(x->>'id', '') from jsonb_array_elements(coalesce(form->'options', '[]')) x);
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
        -- Left alone when the form doesn't mention it.
        whole_ride = coalesce((item->>'whole_ride')::boolean, whole_ride),
        vibe = nullif(item->>'vibe', ''),
        sort = position
      where id = item_id and pace_groups.event_id = saved_id;
    else
      insert into public.pace_groups (
        event_id, option_id, name, speed_min_kph, speed_max_kph, description, lead_id, sweep_id, whole_ride, vibe, sort
      ) values (
        saved_id, (option_ids->>(item->>'option_key'))::uuid, trim(item->>'name'),
        nullif(item->>'speed_min_kph', '')::numeric, nullif(item->>'speed_max_kph', '')::numeric,
        coalesce(item->>'description', ''), nullif(item->>'lead_id', '')::uuid,
        nullif(item->>'sweep_id', '')::uuid, coalesce((item->>'whole_ride')::boolean, false),
        nullif(item->>'vibe', ''), position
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

  if old_links is not null then
    perform public.note_new_route(saved_id, old_links, old_area);
  end if;
  return saved_id;
end;
$function$;
