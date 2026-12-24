-- Team camp: an event over several days with its own schedule.
--
-- 1. A camp is an event of type "camp". Its rides, clinics and meals are
--    ordinary events that point to it (camp_id), each with its own replies.
-- 2. Members reply to the camp once, and can say which days they're there.
-- 3. admin_save_event is replaced to save camp_id. Everything else in it is the
--    same as in the times_tbd_and_kinds migration.

alter table public.events drop constraint events_type_check;
alter table public.events add constraint events_type_check
  check (type in ('ride', 'race', 'community', 'off_bike', 'camp'));

-- Deleting a camp keeps what was on its schedule, as events of their own.
alter table public.events add column camp_id uuid references public.events (id) on delete set null;
alter table public.events add constraint events_camp_not_in_camp check (camp_id is null or type <> 'camp');
create index events_camp_idx on public.events (camp_id);
comment on column public.events.camp_id is 'The team camp this event is part of, if any.';

create function public.check_camp()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.camp_id is not null and not exists (
    select 1 from public.events where id = new.camp_id and type = 'camp'
  ) then
    raise exception 'That team camp no longer exists.';
  end if;
  if tg_op = 'UPDATE' and old.type = 'camp' and new.type <> 'camp' and exists (
    select 1 from public.events where camp_id = new.id
  ) then
    raise exception 'This camp has events on its schedule, so it has to stay a team camp.';
  end if;
  return new;
end;
$$;
revoke execute on function public.check_camp() from public, anon, authenticated;

create trigger events_check_camp
  before insert or update of camp_id, type on public.events
  for each row execute function public.check_camp();

-- Which days of a camp someone is there. Empty means the whole camp.
alter table public.rsvps add column camp_days date[];
comment on column public.rsvps.camp_days is 'Team camps: the days they are there. Null means all of it.';

create function public.check_camp_days()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ev public.events;
  first_day date;
  last_day date;
begin
  if new.camp_days is null then
    return new;
  end if;
  select * into ev from public.events where id = new.event_id;
  if ev.type <> 'camp' or new.response = 'not_going' or cardinality(new.camp_days) = 0 then
    new.camp_days := null;
    return new;
  end if;
  first_day := (ev.starts_at at time zone 'America/Los_Angeles')::date;
  last_day := (coalesce(ev.ends_at, ev.starts_at) at time zone 'America/Los_Angeles')::date;
  if exists (select 1 from unnest(new.camp_days) d where d is null or d < first_day or d > last_day) then
    raise exception 'Pick days when the camp is on.';
  end if;
  new.camp_days := array(select distinct d from unnest(new.camp_days) d order by d);
  if cardinality(new.camp_days) = last_day - first_day + 1 then
    new.camp_days := null;
  end if;
  return new;
end;
$$;
revoke execute on function public.check_camp_days() from public, anon, authenticated;

-- Only when the reply itself changes, so moving the camp never blocks anything.
create trigger rsvps_check_camp_days
  before insert or update of camp_days, response on public.rsvps
  for each row execute function public.check_camp_days();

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
      audience, ride_area, rollout_time, end_name, end_address, times_tbd, camp_id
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
      nullif(trim(form->>'end_address'), ''), coalesce((form->>'times_tbd')::boolean, false),
      nullif(form->>'camp_id', '')::uuid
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
      end_address = nullif(trim(form->>'end_address'), ''),
      times_tbd = coalesce((form->>'times_tbd')::boolean, false),
      -- Left alone when the form doesn't mention it.
      camp_id = case when form ? 'camp_id' then nullif(form->>'camp_id', '')::uuid else camp_id end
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
$function$;
