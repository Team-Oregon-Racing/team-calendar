-- Event managers can add events for any organizer, like admins (Katie, 2027-01-01).
-- They can change, cancel and delete every Team Oregon event, and any other event
-- they added themselves. Other organizers' events that someone else added (such as
-- OBRA races) and admins only events stay with admins.

create function public.manager_event(organizer uuid, event_audience text, creator uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.team_event(organizer, event_audience)
    or (event_audience is distinct from 'admins' and creator is not null and creator = (select auth.uid()));
$$;
revoke execute on function public.manager_event(uuid, text, uuid) from public, anon;
grant execute on function public.manager_event(uuid, text, uuid) to authenticated;

create or replace function public.can_manage_event(event uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin() or (
    public.is_event_manager()
    and exists (
      select 1 from public.events e where e.id = event and public.manager_event(e.organizer_id, e.audience, e.created_by))
  );
$$;

create or replace function public.can_manage_series(series uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin() or (
    public.is_event_manager()
    and not exists (
      select 1 from public.events e
      where e.series_id = series and not public.manager_event(e.organizer_id, e.audience, e.created_by))
  );
$$;

drop policy "Admins and event managers can add events" on public.events;
drop policy "Admins and event managers can change events" on public.events;
create policy "Admins and event managers can add events" on public.events for insert to authenticated
  with check (public.is_admin() or (public.is_event_manager() and public.manager_event(organizer_id, audience, created_by)));
create policy "Admins and event managers can change events" on public.events for update to authenticated
  using (public.can_manage_event(id))
  with check (public.is_admin() or (public.is_event_manager() and public.manager_event(organizer_id, audience, created_by)));

-- "Add new…" in the event form: a name only, never another team organizer.
create policy "Event managers can add organizers" on public.organizers for insert to authenticated
  with check (public.is_event_manager() and not is_team);

-- The same as before, apart from what event managers may save.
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
  item jsonb;
  item_id uuid;
  position integer;
  is_ride boolean := form->>'type' in ('ride', 'run');
  ride_vibe text := case when form->>'type' in ('ride', 'run') then nullif(form->>'vibe', '') end;
  is_no_drop boolean := form->>'type' in ('ride', 'run') and coalesce((form->>'no_drop')::boolean, false);
  cafe boolean := (form->>'cafe_stop')::boolean;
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

  -- The event itself.
  if saved_id is null then
    insert into public.events (
      type, title, description, starts_at, ends_at, location_type, location_name, address, map_url,
      virtual_platform, join_url, organizer_id, discipline_id, subdiscipline_id, vibe,
      community_type, registration_url, website_url, wtfnb_only, created_by,
      audience, ride_area, rollout_time, end_name, end_address, times_tbd, camp_id,
      cafe_stop, cafe_name, cafe_address, no_drop, run_type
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
      case when form->>'type' = 'run' then nullif(form->>'run_type', '') end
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

  return saved_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_save_events(forms jsonb, series jsonb DEFAULT NULL::jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  form jsonb;
  saved uuid;
  first_saved uuid;
  the_series uuid := nullif(series->>'id', '')::uuid;
begin
  if not (public.is_admin() or public.is_event_manager()) then
    raise exception 'Only admins and event managers can add or change events.';
  end if;
  if the_series is not null and not public.can_manage_series(the_series) then
    raise exception 'Event managers can change Team Oregon events, and others they added.';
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
$function$;
