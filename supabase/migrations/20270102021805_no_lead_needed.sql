-- Some of Team Oregon's rides and runs don't need a lead or sweep. Saying so
-- leaves the spots out, so nobody is asked to fill them.

alter table public.events add column no_leads boolean not null default false;
comment on column public.events.no_leads is 'A ride or run that does not need a lead or sweep.';

-- Whether an event can have leads and sweeps: Team Oregon's own, unless it needs none.
create function public.has_leads(event uuid)
returns boolean
language sql
stable security definer
set search_path = ''
as $$
  select public.organized_by_team(event)
    and not coalesce((select e.no_leads from public.events e where e.id = event), false);
$$;
revoke execute on function public.has_leads(uuid) from public, anon, authenticated;

create or replace function public.leave_out_leads()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_leads(new.event_id) then
    new.lead_id := null;
    new.sweep_id := null;
    new.lead_out_id := null;
    new.sweep_out_id := null;
  end if;
  return new;
end;
$$;

-- Takes the leads off when the event goes to another club or no longer needs
-- any. They stay signed up, and whoever offered is told why.
create or replace function public.organizer_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_leads(new.id) then
    update public.pace_groups set lead_id = null, sweep_id = null, lead_out_id = null, sweep_out_id = null
      where event_id = new.id and num_nonnulls(lead_id, sweep_id, lead_out_id, sweep_out_id) > 0;
  end if;
  if new.no_leads and not old.no_leads then
    update public.lead_offers o
      set status = 'declined', reply = 'This event doesn''t need a lead or sweep after all.',
        decided_by = auth.uid(), decided_at = now()
      from public.pace_groups g
      where g.id = o.pace_group_id and g.event_id = new.id and o.status = 'waiting';
  end if;
  return null;
end;
$$;

drop trigger events_organizer_changed on public.events;
create trigger events_organizer_changed
  after update of organizer_id, no_leads on public.events
  for each row when (new.organizer_id is distinct from old.organizer_id or new.no_leads is distinct from old.no_leads)
  execute function public.organizer_changed();

-- The same as before, plus no_leads.
CREATE OR REPLACE FUNCTION public.offer_to_lead(pace_group uuid, as_role text, message text DEFAULT ''::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  spot public.pace_groups;
  ev public.events;
begin
  if not coalesce(public.is_member(), false) then
    raise exception 'Only members can volunteer.' using errcode = '42501';
  end if;
  if as_role is null or as_role not in ('lead', 'sweep') then
    raise exception 'Choose lead or sweep.';
  end if;
  select * into spot from public.pace_groups where id = pace_group for update;
  select * into ev from public.events where id = spot.event_id;
  if ev.id is null or (ev.audience = 'admins' and not public.is_admin()) then
    raise exception 'This event no longer exists.';
  end if;
  if ev.type not in ('ride', 'run') or not public.organized_by_team(ev.id) then
    raise exception 'Only rides and runs organized by Team Oregon have a lead and sweep.';
  end if;
  if ev.no_leads then
    raise exception 'This event doesn''t need a lead or sweep.';
  end if;
  if ev.canceled_at is not null then
    raise exception 'This event has been canceled.';
  end if;
  if ev.starts_at <= now() then
    raise exception 'This event has already started.';
  end if;
  if ev.wtfnb_only and not exists (select 1 from public.members where id = me and wtfnb) then
    raise exception 'This event is WTFNB+ only.';
  end if;
  if exists (select 1 from public.pace_groups g where g.event_id = ev.id and me in (g.lead_id, g.sweep_id)) then
    raise exception 'You already lead or sweep on this event.';
  end if;
  if (case as_role when 'lead' then spot.lead_id else spot.sweep_id end) is not null then
    raise exception 'Someone already has this spot. Reload the page to see who.';
  end if;
  if exists (select 1 from public.lead_offers
      where pace_group_id = spot.id and role = as_role and member_id = me and status = 'declined') then
    raise exception 'An admin has already answered your offer for this spot.';
  end if;

  insert into public.lead_offers (pace_group_id, role, member_id, note)
  values (spot.id, as_role, me, trim(coalesce(message, '')))
  on conflict (pace_group_id, role, member_id) do update
    set note = excluded.note, status = 'waiting', reply = '', decided_by = null, decided_at = null, created_at = now();
end;
$function$;

-- The same as before, plus no_leads.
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
      cafe_stop, cafe_name, cafe_address, no_drop, run_type, no_leads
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
      is_ride and coalesce((form->>'no_leads')::boolean, false)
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

  return saved_id;
end;
$function$;
