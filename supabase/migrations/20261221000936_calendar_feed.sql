-- Private calendar feeds (/ical/<token>/all.ics and /ical/<token>/mine.ics).
--
-- Calendar apps such as Google Calendar fetch the feed without signing in,
-- so the private token in the address is the only proof of who is asking.
-- This function takes that token and returns only what that member could
-- see in the app anyway. Row-level security stays on for every table; the
-- function runs with the owner's rights only so it can look up the token.
--
-- An unknown token, or a removed member's token, returns null (the page
-- then says "not found"). Tokens are 48 random characters, so guessing one
-- isn't practical, and members can reset theirs on /me.

create function public.calendar_feed(p_token text, p_only_mine boolean)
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

comment on function public.calendar_feed(text, boolean) is
  'One member''s calendar feed, found by their private token. Null for unknown or removed members.';

-- Calendar apps call this without signing in.
revoke execute on function public.calendar_feed(text, boolean) from public;
grant execute on function public.calendar_feed(text, boolean) to anon, authenticated;
