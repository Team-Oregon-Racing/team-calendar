-- Events only admins can see, such as board meetings.
--
-- Rules, in plain words:
-- * An event marked "Admins only" (audience = 'admins') can only be read by
--   admins. To everyone else it doesn't exist.
-- * Its replies, links, distances, pace groups and repeat pattern are hidden
--   with it: each can only be read by someone who can read its event.
-- * Only admins can reply to one, or lead or sweep it.
-- * The private calendar feed leaves it out, unless the feed is an admin's.
-- * Races are always open to anyone who registers, so they can't be admins only.

alter table public.events drop constraint events_audience_check;
alter table public.events add constraint events_audience_check
  check (audience in ('team', 'community', 'admins'));
alter table public.events add constraint events_admins_only_not_race
  check (audience is distinct from 'admins' or type <> 'race');

-- ---------------------------------------------------------------------------
-- Who can read what
-- ---------------------------------------------------------------------------

drop policy "Members can see events" on public.events;
create policy "Members can see events, except admins only ones"
  on public.events for select to authenticated
  using (
    (select public.is_member())
    and (audience is distinct from 'admins' or (select public.is_admin()))
  );

-- The rule above also applies inside these, so they follow the event.
drop policy "Members can see event_links" on public.event_links;
create policy "Members can see event_links of events they can see"
  on public.event_links for select to authenticated
  using ((select public.is_member()) and exists (select 1 from public.events e where e.id = event_id));

drop policy "Members can see event_options" on public.event_options;
create policy "Members can see event_options of events they can see"
  on public.event_options for select to authenticated
  using ((select public.is_member()) and exists (select 1 from public.events e where e.id = event_id));

drop policy "Members can see pace_groups" on public.pace_groups;
create policy "Members can see pace_groups of events they can see"
  on public.pace_groups for select to authenticated
  using ((select public.is_member()) and exists (select 1 from public.events e where e.id = event_id));

drop policy "Members can see RSVPs" on public.rsvps;
create policy "Members can see RSVPs of events they can see"
  on public.rsvps for select to authenticated
  using ((select public.is_member()) and exists (select 1 from public.events e where e.id = event_id));

drop policy "Members can see race categories" on public.rsvp_categories;
create policy "Members can see race categories of events they can see"
  on public.rsvp_categories for select to authenticated
  using ((select public.is_member()) and exists (select 1 from public.rsvps r where r.id = rsvp_id));

drop policy "Members can see event_series" on public.event_series;
create policy "Members can see event_series of events they can see"
  on public.event_series for select to authenticated
  using (
    (select public.is_admin())
    or ((select public.is_member()) and exists (select 1 from public.events e where e.series_id = event_series.id))
  );

drop policy "Members can change their own RSVP" on public.rsvps;
create policy "Members can change their own RSVP"
  on public.rsvps for update to authenticated
  using (
    public.is_member()
    and (member_id = (select auth.uid()) or public.is_admin())
    and exists (select 1 from public.events e where e.id = event_id)
  )
  with check (
    (member_id = (select auth.uid()) or public.is_admin())
    and exists (select 1 from public.events e where e.id = event_id)
  );

-- ---------------------------------------------------------------------------
-- Who can reply, lead and sweep: the latest versions, plus the admins only check
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.check_rsvp()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  ev public.events;
begin
  select * into ev from public.events where id = new.event_id;

  if ev.audience = 'admins' and tg_op = 'INSERT' and not exists (
    select 1 from public.members where id = new.member_id and role = 'admin' and removed_at is null
  ) then
    raise exception 'This event is for admins only.';
  end if;

  if ev.canceled_at is not null and tg_op = 'INSERT' then
    raise exception 'This event has been canceled.';
  end if;

  if ev.wtfnb_only and not exists (
    select 1 from public.members where id = new.member_id and wtfnb
  ) then
    raise exception 'This event is WTFNB+ only.';
  end if;

  if ev.type = 'ride' then
    if new.response not in ('going', 'maybe') then
      raise exception 'Ride RSVPs are going or maybe.';
    end if;
    new.racing := false;
    new.volunteering := false;
    new.spectating := false;
    new.volunteer_note := null;

  elsif ev.type = 'race' then
    if not (new.racing or new.volunteering or new.spectating) then
      raise exception 'Pick racing, volunteering or spectating.';
    end if;
    if new.racing and new.response not in ('registered', 'going', 'considering') then
      raise exception 'Racers are registered, going or considering.';
    end if;
    if not new.racing and new.response not in ('going', 'maybe') then
      raise exception 'Volunteers and spectators are going or maybe.';
    end if;
    if not new.volunteering then
      new.volunteer_note := null;
    end if;
    new.option_id := null;
    new.pace_group_id := null;

  else
    if new.response not in ('going', 'maybe', 'not_going') then
      raise exception 'RSVPs for this event are going, maybe or not going.';
    end if;
    new.option_id := null;
    new.pace_group_id := null;
    new.racing := false;
    new.volunteering := false;
    new.spectating := false;
    new.volunteer_note := null;
  end if;

  if new.option_id is not null and not exists (
    select 1 from public.event_options
    where id = new.option_id and event_id = new.event_id
  ) then
    raise exception 'That distance belongs to a different event.';
  end if;

  if new.pace_group_id is not null then
    if not exists (
      select 1 from public.pace_groups
      where id = new.pace_group_id and event_id = new.event_id
    ) then
      raise exception 'That pace group belongs to a different event.';
    end if;
    -- Picking a pace group under a distance also picks that distance.
    new.option_id := coalesce(
      (select option_id from public.pace_groups where id = new.pace_group_id),
      new.option_id
    );
  end if;

  new.updated_at := now();
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.check_lead_sweep_wtfnb()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if (select wtfnb_only from public.events where id = new.event_id) then
    if exists (
      select 1 from public.members
      where id in (new.lead_id, new.sweep_id) and not wtfnb
    ) then
      raise exception 'Leads and sweeps on a WTFNB+ only event must be WTFNB+ members.';
    end if;
  end if;
  if (select audience from public.events where id = new.event_id) = 'admins' then
    if exists (
      select 1 from public.members
      where id in (new.lead_id, new.sweep_id) and (role <> 'admin' or removed_at is not null)
    ) then
      raise exception 'Leads and sweeps on an admins only event must be admins.';
    end if;
  end if;
  return new;
end;
$function$;

-- ---------------------------------------------------------------------------
-- The calendar feed from the times_tbd_and_kinds migration, plus the check
-- ---------------------------------------------------------------------------

create or replace function public.calendar_feed(p_token text, p_only_mine boolean)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select m.id, m.units, m.role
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
      and (e.audience is distinct from 'admins' or me.role = 'admin')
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
          'times_tbd', e.times_tbd,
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
