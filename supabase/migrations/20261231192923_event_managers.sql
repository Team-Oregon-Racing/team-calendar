-- Event managers: a third role between member and admin (Katie, 2026-12-31).
-- They can add, change and cancel every Team Oregon event (organizer marked as
-- the team, and not an admins only event), choose leads and sweeps, answer
-- volunteers, and fix who was there. They can't invite or remove members,
-- change roles, touch other organizers' events (such as OBRA races), see admins
-- only events, or use Integrations, Reports and Organizers.

alter table public.members drop constraint members_role_check;
alter table public.members add constraint members_role_check check (role in ('admin', 'event_manager', 'member'));
alter table public.invites drop constraint if exists invites_role_check;
alter table public.invites add constraint invites_role_check check (role in ('admin', 'event_manager', 'member'));

create function public.is_event_manager()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.members
    where id = (select auth.uid()) and removed_at is null and role = 'event_manager'
  );
$$;

-- Whether an event with this organizer and audience is one event managers look after.
create function public.team_event(organizer uuid, event_audience text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select event_audience is distinct from 'admins'
    and coalesce((select is_team from public.organizers where id = organizer), false);
$$;

-- Whether the signed-in person may add, change or cancel this event and its details.
create function public.can_manage_event(event uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin() or (
    public.is_event_manager()
    and exists (select 1 from public.events e where e.id = event and public.team_event(e.organizer_id, e.audience))
  );
$$;

-- A repeating series, when every date in it is one they may manage.
create function public.can_manage_series(series uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin() or (
    public.is_event_manager()
    and not exists (
      select 1 from public.events e where e.series_id = series and not public.team_event(e.organizer_id, e.audience))
  );
$$;

revoke execute on function public.team_event(uuid, text) from public, anon;
revoke execute on function public.is_event_manager() from public, anon;
revoke execute on function public.can_manage_event(uuid) from public, anon;
revoke execute on function public.can_manage_series(uuid) from public, anon;

-- Events.
drop policy "Admins can add events" on public.events;
drop policy "Admins can change events" on public.events;
drop policy "Admins can delete events" on public.events;
create policy "Admins and event managers can add events" on public.events for insert to authenticated
  with check (public.is_admin() or (public.is_event_manager() and public.team_event(organizer_id, audience)));
create policy "Admins and event managers can change events" on public.events for update to authenticated
  using (public.can_manage_event(id))
  with check (public.is_admin() or (public.is_event_manager() and public.team_event(organizer_id, audience)));
create policy "Admins and event managers can delete events" on public.events for delete to authenticated
  using (public.can_manage_event(id));

drop policy "Admins can add event_options" on public.event_options;
drop policy "Admins can change event_options" on public.event_options;
drop policy "Admins can delete event_options" on public.event_options;
create policy "Admins and event managers can add event_options" on public.event_options for insert to authenticated
  with check (public.can_manage_event(event_id));
create policy "Admins and event managers can change event_options" on public.event_options for update to authenticated
  using (public.can_manage_event(event_id)) with check (public.can_manage_event(event_id));
create policy "Admins and event managers can delete event_options" on public.event_options for delete to authenticated
  using (public.can_manage_event(event_id));

drop policy "Admins can add pace_groups" on public.pace_groups;
drop policy "Admins can change pace_groups" on public.pace_groups;
drop policy "Admins can delete pace_groups" on public.pace_groups;
create policy "Admins and event managers can add pace_groups" on public.pace_groups for insert to authenticated
  with check (public.can_manage_event(event_id));
create policy "Admins and event managers can change pace_groups" on public.pace_groups for update to authenticated
  using (public.can_manage_event(event_id)) with check (public.can_manage_event(event_id));
create policy "Admins and event managers can delete pace_groups" on public.pace_groups for delete to authenticated
  using (public.can_manage_event(event_id));

drop policy "Admins can add event_links" on public.event_links;
drop policy "Admins can change event_links" on public.event_links;
drop policy "Admins can delete event_links" on public.event_links;
create policy "Admins and event managers can add event_links" on public.event_links for insert to authenticated
  with check (public.can_manage_event(event_id));
create policy "Admins and event managers can change event_links" on public.event_links for update to authenticated
  using (public.can_manage_event(event_id)) with check (public.can_manage_event(event_id));
create policy "Admins and event managers can delete event_links" on public.event_links for delete to authenticated
  using (public.can_manage_event(event_id));

drop policy "Admins can add event_series" on public.event_series;
drop policy "Admins can change event_series" on public.event_series;
drop policy "Admins can delete event_series" on public.event_series;
create policy "Admins and event managers can add event_series" on public.event_series for insert to authenticated
  with check (public.is_admin() or public.is_event_manager());
create policy "Admins and event managers can change event_series" on public.event_series for update to authenticated
  using (public.can_manage_series(id)) with check (public.can_manage_series(id));
create policy "Admins and event managers can delete event_series" on public.event_series for delete to authenticated
  using (public.can_manage_series(id));

-- Saving a new series reads it back before its dates exist.
drop policy "Members can see event_series of events they can see" on public.event_series;
create policy "Members can see event_series of events they can see" on public.event_series for select to authenticated
  using ((select public.is_admin()) or (select public.is_event_manager())
    or ((select public.is_member()) and exists (select 1 from public.events e where e.series_id = event_series.id)));

-- Replies, race categories, attendance and volunteer offers on events they manage.
drop policy "Members can RSVP for themselves" on public.rsvps;
create policy "Members can RSVP for themselves" on public.rsvps for insert to authenticated
  with check (public.is_member() and (member_id = (select auth.uid()) or public.can_manage_event(event_id)));
drop policy "Members can change their own RSVP" on public.rsvps;
create policy "Members can change their own RSVP" on public.rsvps for update to authenticated
  using (public.is_member() and (member_id = (select auth.uid()) or public.can_manage_event(event_id))
    and exists (select 1 from public.events e where e.id = rsvps.event_id))
  with check ((member_id = (select auth.uid()) or public.can_manage_event(event_id))
    and exists (select 1 from public.events e where e.id = rsvps.event_id));
drop policy "Members can remove their own RSVP" on public.rsvps;
create policy "Members can remove their own RSVP" on public.rsvps for delete to authenticated
  using (public.is_member() and (member_id = (select auth.uid()) or public.can_manage_event(event_id)));

drop policy "Members can pick their own race categories" on public.rsvp_categories;
create policy "Members can pick their own race categories" on public.rsvp_categories for insert to authenticated
  with check (public.is_member() and exists (
    select 1 from public.rsvps r
    where r.id = rsvp_categories.rsvp_id and (r.member_id = (select auth.uid()) or public.can_manage_event(r.event_id))));
drop policy "Members can remove their own race categories" on public.rsvp_categories;
create policy "Members can remove their own race categories" on public.rsvp_categories for delete to authenticated
  using (public.is_member() and exists (
    select 1 from public.rsvps r
    where r.id = rsvp_categories.rsvp_id and (r.member_id = (select auth.uid()) or public.can_manage_event(r.event_id))));

drop policy "Members can see their own attendance, admins all" on public.attendance;
create policy "Members can see their own attendance, managers all" on public.attendance for select to authenticated
  using ((select public.is_member()) and (member_id = (select auth.uid()) or public.can_manage_event(event_id)));

drop policy "Members can see their own offers, admins all" on public.lead_offers;
create policy "Members can see their own offers, managers all" on public.lead_offers for select to authenticated
  using ((select public.is_member()) and (member_id = (select auth.uid())
    or public.can_manage_event((select g.event_id from public.pace_groups g where g.id = lead_offers.pace_group_id))));

-- The functions behind the event form, the leads drawer and "Add people".

CREATE OR REPLACE FUNCTION public.admin_answer_offer(offer uuid, accept boolean, message text DEFAULT ''::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  o public.lead_offers;
begin
  select * into o from public.lead_offers where id = offer for update;
  if not coalesce(public.can_manage_event((select event_id from public.pace_groups where id = o.pace_group_id)), false) then
    raise exception 'Only admins and event managers can answer offers.' using errcode = '42501';
  end if;
  if o.id is null or o.status <> 'waiting' then
    raise exception 'This offer was already answered or taken back.';
  end if;

  if not accept then
    update public.lead_offers
      set status = 'declined', reply = trim(coalesce(message, '')), decided_by = auth.uid(), decided_at = now()
      where id = o.id;
    return;
  end if;

  -- Signs them up as going, and settles this and the other offers (see close_lead_offers).
  if o.role = 'lead' then
    update public.pace_groups set lead_id = o.member_id where id = o.pace_group_id and lead_id is null;
  else
    update public.pace_groups set sweep_id = o.member_id where id = o.pace_group_id and sweep_id is null;
  end if;
  if not exists (select 1 from public.lead_offers where id = o.id and status = 'accepted') then
    raise exception 'This spot can''t be filled any more. Reload the page to see why.';
  end if;
end;
$function$;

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
    raise exception 'Event managers can change Team Oregon events only.';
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

  if new_organizer is not null and not public.is_admin() then
    raise exception 'Only admins can add organizers. Choose Team Oregon.';
  end if;
  if not public.is_admin() and not public.team_event(organizer, nullif(form->>'audience', '')) then
    raise exception 'Event managers can add Team Oregon events only, for the team or the community.';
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
      virtual_platform, join_url, organizer_id, discipline_id, subdiscipline_id, vibe,
      community_type, registration_url, website_url, wtfnb_only, created_by,
      audience, ride_area, rollout_time, end_name, end_address, times_tbd, camp_id,
      cafe_stop, cafe_name, cafe_address, no_drop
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
      is_no_drop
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
    raise exception 'Event managers can change Team Oregon events only.';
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

CREATE OR REPLACE FUNCTION public.admin_update_attendance(event uuid, add_people uuid[], remove_people uuid[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  ev public.events;
begin
  select * into ev from public.events where id = event;
  if not coalesce(public.can_manage_event(event), false) then
    raise exception 'Only admins and event managers can do this.' using errcode = '42501';
  end if;
  if ev.id is null then
    raise exception 'This event no longer exists.';
  end if;
  if ev.canceled_at is not null then
    raise exception 'This event was canceled.';
  end if;
  if public.event_end(ev.starts_at, ev.ends_at) > now() then
    raise exception 'You can add people once the event is over.';
  end if;
  if exists (
    select 1 from unnest(add_people) as p (id)
    left join public.members m on m.id = p.id
    where m.id is null or m.removed_at is not null
      or (ev.wtfnb_only and not m.wtfnb)
      or (ev.audience = 'admins' and m.role <> 'admin')
  ) then
    raise exception 'Someone you chose can''t be added to this event. Reload the page and try again.';
  end if;

  delete from public.attendance
  where event_id = ev.id and member_id = any (remove_people) and added_by is not null and attended;
  -- Whatever a member already said stays.
  insert into public.attendance (event_id, member_id, attended, added_by)
  select distinct ev.id, p.id, true, auth.uid() from unnest(add_people) as p (id)
  on conflict (event_id, member_id) do nothing;
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_update_past_event(event uuid, new_title text, new_description text, links jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if not coalesce(public.can_manage_event(event), false) then
    raise exception 'Only admins and event managers can change events.' using errcode = '42501';
  end if;
  if trim(coalesce(new_title, '')) = '' then
    raise exception 'Please enter a title.';
  end if;
  update public.events set title = trim(new_title), description = trim(coalesce(new_description, '')) where id = event;
  if not found then
    raise exception 'This event no longer exists.';
  end if;

  delete from public.event_links l
  where l.event_id = event and l.option_id is null
    and l.id::text not in (select coalesce(x->>'id', '') from jsonb_array_elements(links) x);
  update public.event_links l set label = trim(x.item->>'label'), url = x.item->>'url', sort = x.place
  from jsonb_array_elements(links) with ordinality as x (item, place)
  where l.event_id = event and l.option_id is null and l.id::text = x.item->>'id';
  insert into public.event_links (event_id, kind, label, url, sort)
  select event, 'other', trim(x.item->>'label'), x.item->>'url', x.place
  from jsonb_array_elements(links) with ordinality as x (item, place)
  where coalesce(x.item->>'id', '') = '';
end;
$function$;

CREATE OR REPLACE FUNCTION public.event_editor(event uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(nullif(m.full_name, ''), 'Someone else')
  from public.event_edits x
  join public.members m on m.id = x.admin_id
  where x.event_id = event and x.admin_id <> auth.uid() and x.last_active > now() - interval '5 minutes'
    and public.can_manage_event(event);
$function$;

CREATE OR REPLACE FUNCTION public.start_editing(event uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not coalesce(public.can_manage_event(event), false) then
    raise exception 'Only admins and event managers can change events.' using errcode = '42501';
  end if;
  insert into public.event_edits as x (event_id, admin_id)
  select e.id, auth.uid() from public.events e where e.id = event
  on conflict (event_id) do update set admin_id = excluded.admin_id, last_active = now()
    where x.admin_id = excluded.admin_id or x.last_active <= now() - interval '5 minutes';
  return public.event_editor(event);
end;
$function$;

-- Event managers choose leads and sweeps for WTFNB+ only events too, so they
-- need to know who can be chosen. Only admins see the private label on profiles.

CREATE OR REPLACE FUNCTION public.wtfnb_members()
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select m.id from public.members m
  where m.wtfnb and public.is_member() and (m.id = auth.uid() or public.is_admin() or public.is_event_manager());
$function$;
