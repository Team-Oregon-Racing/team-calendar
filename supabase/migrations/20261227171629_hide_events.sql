-- Members can hide events, or every date of a recurring one, that they're not
-- interested in. It's private, only changes what they see, and can be undone.

create table public.hidden_events (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null default auth.uid() references public.members (id) on delete cascade,
  event_id uuid references public.events (id) on delete cascade,
  series_id uuid references public.event_series (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(event_id, series_id) = 1),
  unique (member_id, event_id),
  unique (member_id, series_id)
);
comment on table public.hidden_events is 'Private: what a member chose not to see. One event, or a whole series.';
create index hidden_events_event_idx on public.hidden_events (event_id);
create index hidden_events_series_idx on public.hidden_events (series_id);

alter table public.hidden_events enable row level security;
revoke all on public.hidden_events from anon, authenticated;
grant select, insert, delete on public.hidden_events to authenticated;
create policy "Members keep their own hidden events" on public.hidden_events
  for all to authenticated
  using (member_id = (select auth.uid()) and (select public.is_member()))
  with check (member_id = (select auth.uid()) and (select public.is_member()));

-- Going, maybe, helping, leading or sweeping: these events are never hidden.
create function public.takes_part(ev uuid, who uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.rsvps r where r.event_id = ev and r.member_id = who and r.response <> 'not_going')
    or exists (select 1 from public.pace_groups g where g.event_id = ev and who in (g.lead_id, g.sweep_id));
$$;

-- Everything hidden from a member, and why: the event itself, its series, or
-- the team camp it's part of. Row-level security means members only get their own.
create function public.hidden_from(who uuid) returns table (event_id uuid, how text)
language sql stable set search_path = '' as $$
  select e.id, min(case when h.event_id = e.id then 'event' when h.series_id = e.series_id then 'series' else 'camp' end)
  from public.hidden_events h
  join public.events e on e.id = h.event_id or e.series_id = h.series_id or e.camp_id = h.event_id
  where h.member_id = who
    and not public.takes_part(e.id, who)
    and (h.event_id is distinct from e.camp_id or not public.takes_part(e.camp_id, who))
  group by e.id;
$$;

create function public.my_hidden_events() returns table (event_id uuid, how text)
language sql stable set search_path = '' as $$ select * from public.hidden_from(auth.uid()); $$;

create function public.hide_event(event uuid, whole_series boolean default false) returns void
language plpgsql set search_path = '' as $$
declare
  found_event record;
begin
  -- Admins only events don't exist for anyone else.
  select e.id, e.series_id into found_event from public.events e where e.id = hide_event.event;
  if not found then raise exception 'This event no longer exists.'; end if;
  if whole_series and found_event.series_id is not null then
    insert into public.hidden_events (series_id) values (found_event.series_id) on conflict do nothing;
  else
    insert into public.hidden_events (event_id) values (found_event.id) on conflict do nothing;
  end if;
end $$;

-- Shows an event again, with every date of its series if that's what was hidden.
create function public.unhide_event(event uuid) returns void
language sql set search_path = '' as $$
  delete from public.hidden_events h
  using public.events e
  where e.id = unhide_event.event
    and h.member_id = auth.uid()
    and (h.event_id = e.id or h.series_id = e.series_id);
$$;

revoke execute on function public.takes_part(uuid, uuid), public.hidden_from(uuid), public.my_hidden_events(),
  public.hide_event(uuid, boolean), public.unhide_event(uuid) from public, anon;
grant execute on function public.takes_part(uuid, uuid), public.hidden_from(uuid), public.my_hidden_events(),
  public.hide_event(uuid, boolean), public.unhide_event(uuid) to authenticated;

-- The same as before, but hidden events stay out of the member's own calendar app too.
CREATE OR REPLACE FUNCTION public.calendar_feed(p_token text, p_only_mine boolean)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
      and not exists (select 1 from public.hidden_from(me.id) h where h.event_id = e.id)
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
          'cafe_stop', e.cafe_stop,
          'cafe_name', e.cafe_name,
          'cafe_address', e.cafe_address,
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
$function$;

-- The same as before, but a new date of a hidden series isn't news.
CREATE OR REPLACE FUNCTION public.event_news(upcoming_until timestamp with time zone)
 RETURNS TABLE(upcoming boolean, calendar boolean)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select
    coalesce(bool_or(e.starts_at < upcoming_until and e.created_at > greatest(v.upcoming_at, v.calendar_at)), false),
    coalesce(bool_or(e.starts_at >= upcoming_until or e.created_at > v.upcoming_at), false)
  from public.event_visits v
  join public.events e on e.created_at > v.calendar_at
  where v.member_id = auth.uid()
    and e.canceled_at is null
    and coalesce(e.ends_at, e.starts_at) >= now()
    and e.created_by is distinct from v.member_id
    and not exists (select 1 from public.hidden_from(v.member_id) h where h.event_id = e.id);
$function$;
