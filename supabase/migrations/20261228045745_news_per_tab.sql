-- "New" on the Upcoming and Calendar tabs: each now clears only when that page
-- is opened. Before, opening Upcoming cleared Calendar's too, and as the app
-- opens on Upcoming, Calendar's hardly ever showed.
create or replace function public.event_news(upcoming_until timestamptz)
returns table (upcoming boolean, calendar boolean)
language sql
stable
set search_path = ''
as $$
  select
    coalesce(bool_or(e.starts_at < upcoming_until and e.created_at > v.upcoming_at), false),
    coalesce(bool_or(e.created_at > v.calendar_at), false)
  from public.event_visits v
  join public.events e on e.id in (select public.new_events())
  where v.member_id = auth.uid()
    and coalesce(e.ends_at, e.starts_at) >= now()
    and not exists (select 1 from public.hidden_from(v.member_id) h where h.event_id = e.id);
$$;
