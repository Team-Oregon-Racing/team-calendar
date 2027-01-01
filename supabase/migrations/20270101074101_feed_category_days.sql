-- As before, and says which day of a race weekend each category is on.
create or replace function public.calendar_feed(p_token text, p_only_mine boolean)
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
              jsonb_build_object('name', o.name, 'distance_km', o.distance_km, 'event_day', o.event_day)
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
