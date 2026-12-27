-- Recurring OBRA races. OBRA lists every date of a weekly race by itself. The
-- site spots the ones that repeat (lib/obra-series.ts) and an admin decides.

alter table public.events add column not_a_series boolean not null default false;
comment on column public.events.not_a_series is
  'An admin decided this OBRA race doesn''t belong to a recurring event, so don''t suggest it again.';

-- Makes upcoming OBRA races one recurring event, or adds them to one.
create function public.admin_group_obra(p_events uuid[], p_rule text, p_series uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  tz constant text := 'America/Los_Angeles';
  wanted integer := (select count(distinct x) from unnest(p_events) x);
  found_count integer;
  first_start timestamptz;
  last_start timestamptz;
  series uuid := p_series;
begin
  if not public.is_admin() then
    raise exception 'Only admins can change events.';
  end if;

  perform 1 from public.events e where e.id = any(p_events) order by e.id for update;
  select count(*), min(e.starts_at), max(e.starts_at) into found_count, first_start, last_start
  from public.events e
  where e.id = any(p_events) and e.source = 'obra' and e.series_id is null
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
    -- Only a recurring event made of OBRA races.
    if not exists (select 1 from public.events e where e.series_id = series and e.source = 'obra') then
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
create function public.admin_ungroup_obra(p_series uuid)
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
  where series_id = p_series and source = 'obra'
    and starts_at >= (now() at time zone 'America/Los_Angeles')::date::timestamp at time zone 'America/Los_Angeles';
  if not found then
    raise exception 'These races have changed. Reload the page and try again.';
  end if;
  delete from public.event_series s
  where s.id = p_series and not exists (select 1 from public.events e where e.series_id = s.id);
end;
$$;

revoke execute on function public.admin_group_obra(uuid[], text, uuid), public.admin_ungroup_obra(uuid) from public, anon;
grant execute on function public.admin_group_obra(uuid[], text, uuid), public.admin_ungroup_obra(uuid) to authenticated;
