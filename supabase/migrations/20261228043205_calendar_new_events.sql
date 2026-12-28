-- "New" on the Upcoming and Calendar tabs now only counts events that are marked
-- "New" once you get there (see new_events): added in the last 14 days, and not
-- opened yet. Before, one opened from a link still made the tab say "New".
create or replace function public.event_news(upcoming_until timestamptz)
returns table (upcoming boolean, calendar boolean)
language sql
stable
set search_path = ''
as $$
  select
    coalesce(bool_or(e.starts_at < upcoming_until and e.created_at > greatest(v.upcoming_at, v.calendar_at)), false),
    coalesce(bool_or(e.starts_at >= upcoming_until or e.created_at > v.upcoming_at), false)
  from public.event_visits v
  join public.events e on e.created_at > v.calendar_at
  where v.member_id = auth.uid()
    and e.canceled_at is null
    and coalesce(e.ends_at, e.starts_at) >= now()
    and e.created_by is distinct from v.member_id
    and e.id in (select public.new_events())
    and not exists (select 1 from public.hidden_from(v.member_id) h where h.event_id = e.id);
$$;
