-- Highlights: admins can feature an event, and the most popular ones are found
-- from replies. ("Needs a lead" is worked out from the lead spots.)

-- Only admins can change events, so only they can feature one.
alter table public.events add column featured boolean not null default false;
comment on column public.events.featured is 'An admin wants members to notice it. Shown at the top of Upcoming.';

-- The three events in the next 60 days with the most people going, if at least
-- four are. The same three for everyone, so Admins only events never count.
create function public.popular_events() returns setof uuid
language sql stable set search_path = '' as $$
  select e.id
  from public.events e
  join public.rsvps r on r.event_id = e.id and r.response in ('going', 'registered')
  where e.canceled_at is null
    and e.audience is distinct from 'admins'
    and e.starts_at >= now()
    and e.starts_at < now() + interval '60 days'
  group by e.id
  having count(*) >= 4
  order by count(*) desc, e.starts_at, e.id
  limit 3;
$$;
revoke execute on function public.popular_events() from public, anon;
grant execute on function public.popular_events() to authenticated;
