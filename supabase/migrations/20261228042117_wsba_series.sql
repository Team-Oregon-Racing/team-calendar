-- Recurring WSBA races. WSBA marks some weekly races as such, and the sync links
-- those by itself. Others it lists one date at a time, like OBRA, so admins can
-- now group those too. The two functions below only knew OBRA's races before.

comment on column public.events.not_a_series is
  'An admin decided this imported race doesn''t belong to a recurring event, so don''t suggest it again.';

-- Makes upcoming races one recurring event, or adds them to one.
create or replace function public.admin_group_obra(p_events uuid[], p_rule text, p_series uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  tz constant text := 'America/Los_Angeles';
  wanted integer := (select count(distinct x) from unnest(p_events) x);
  found_count integer;
  origin text;
  first_start timestamptz;
  last_start timestamptz;
  series uuid := p_series;
begin
  if not public.is_admin() then
    raise exception 'Only admins can change events.';
  end if;

  perform 1 from public.events e where e.id = any(p_events) order by e.id for update;
  -- All from the same place: OBRA's races never join WSBA's.
  select e.source into origin from public.events e where e.id = p_events[1] and e.source in ('obra', 'wsba');
  select count(*), min(e.starts_at), max(e.starts_at) into found_count, first_start, last_start
  from public.events e
  where e.id = any(p_events) and e.source = origin and e.series_id is null
    and e.canceled_at is null and e.starts_at >= (now() at time zone tz)::date::timestamp at time zone tz;
  if found_count <> wanted or wanted < (case when p_series is null then 2 else 1 end) then
    raise exception 'These races have changed. Reload the page and try again.';
  end if;

  if series is null then
    if (last_start at time zone tz)::date > (first_start at time zone tz)::date + interval '1 year' then
      raise exception 'A recurring event can cover 12 months at most.';
    end if;
    insert into public.event_series (rrule, start_date, end_date, local_start_time, created_by)
    values (nullif(p_rule, ''), (first_start at time zone tz)::date, (last_start at time zone tz)::date,
      (first_start at time zone tz)::time, (select auth.uid()))
    returning id into series;
  else
    -- Only a recurring event made of races from there.
    if not exists (select 1 from public.events e where e.series_id = series and e.source = origin) then
      raise exception 'These races have changed. Reload the page and try again.';
    end if;
    update public.event_series s set
      start_date = least(s.start_date, (first_start at time zone tz)::date),
      end_date = greatest(s.end_date, (last_start at time zone tz)::date)
    where s.id = series;
  end if;

  update public.events set series_id = series, not_a_series = false where id = any(p_events);
  return series;
end;
$$;

-- Undoes it: the upcoming races stand alone again. Ones that are over stay as they were.
create or replace function public.admin_ungroup_obra(p_series uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can change events.';
  end if;
  update public.events set series_id = null
  where series_id = p_series and source in ('obra', 'wsba')
    and starts_at >= (now() at time zone 'America/Los_Angeles')::date::timestamp at time zone 'America/Los_Angeles';
  if not found then
    raise exception 'These races have changed. Reload the page and try again.';
  end if;
  delete from public.event_series s
  where s.id = p_series and not exists (select 1 from public.events e where e.series_id = s.id);
end;
$$;
