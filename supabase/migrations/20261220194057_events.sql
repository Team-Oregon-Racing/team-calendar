-- Events and everything attached to them: disciplines, distances or
-- categories, pace groups, links and recurring series.
--
-- Access rules, in plain words:
-- * Signed-in members can see every event and its details, including
--   WTFNB+ only events (who can RSVP to those is checked on RSVPs).
-- * Only admins can create, change or delete events and their details.

-- ---------------------------------------------------------------------------
-- Disciplines: a two-level list (discipline, then subtype)
-- ---------------------------------------------------------------------------

create table public.disciplines (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  parent_id uuid references public.disciplines (id) on delete cascade,
  for_rides boolean not null default true,
  for_races boolean not null default true,
  for_community boolean not null default false,
  obra_name text,
  sort integer not null default 0
);

create unique index disciplines_name_key
  on public.disciplines (coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name));

comment on column public.disciplines.obra_name is
  'Discipline name as OBRA lists it, used to map imported races.';

-- ---------------------------------------------------------------------------
-- Recurring series
-- ---------------------------------------------------------------------------

create table public.event_series (
  id uuid primary key default gen_random_uuid(),
  -- Repeat rule in the standard calendar format (RFC 5545 RRULE), for example
  -- FREQ=WEEKLY;BYDAY=TU,TH or FREQ=MONTHLY;BYDAY=5SA
  rrule text,
  start_date date not null,
  end_date date not null,
  local_start_time time not null,
  duration interval,
  extra_dates date[] not null default '{}',
  skipped_dates date[] not null default '{}',
  created_by uuid references public.members (id) on delete set null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date),
  check (end_date <= start_date + interval '12 months')
);

-- ---------------------------------------------------------------------------
-- Events
-- ---------------------------------------------------------------------------

create table public.events (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('ride', 'race', 'community', 'off_bike')),
  title text not null check (length(trim(title)) > 0),
  description text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz,

  location_type text not null default 'in_person'
    check (location_type in ('in_person', 'virtual')),
  location_name text,
  address text,
  map_url text,
  virtual_platform text,
  join_url text,

  organizer_id uuid references public.organizers (id) on delete set null,
  discipline_id uuid references public.disciplines (id) on delete set null,
  subdiscipline_id uuid references public.disciplines (id) on delete set null,
  ride_type text check (ride_type in ('no_drop', 'drop', 'spirited', 'cafe')),
  registration_url text,
  wtfnb_only boolean not null default false,

  series_id uuid references public.event_series (id) on delete set null,
  canceled_at timestamptz,
  created_by uuid references public.members (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- OBRA import
  source text not null default 'manual' check (source in ('manual', 'obra')),
  obra_id integer unique,
  pinned_fields text[] not null default '{}',
  synced_at timestamptz,
  sync_flag text,

  -- Attendance and ratings: links editions of the same event across years
  family_key text,
  guest_count integer not null default 0 check (guest_count >= 0),

  check (ends_at is null or ends_at >= starts_at),
  check (ride_type is null or type = 'ride'),
  check (registration_url is null or type = 'race'),
  check (source = 'manual' or obra_id is not null)
);

create index events_starts_at_idx on public.events (starts_at);
create index events_series_idx on public.events (series_id);

comment on column public.events.pinned_fields is
  'OBRA fields an admin has edited; the daily import leaves these alone.';
comment on column public.events.wtfnb_only is
  'Only members marked WTFNB+ can RSVP or be lead or sweep.';

-- Distances (rides and races) or race categories
create table public.event_options (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  distance_km numeric(6, 1) check (distance_km is null or distance_km > 0),
  womens_specific boolean not null default false,
  event_day date,
  discipline_id uuid references public.disciplines (id) on delete set null,
  sort integer not null default 0
);

create index event_options_event_idx on public.event_options (event_id);

comment on column public.event_options.womens_specific is
  'Women''s specific (WTFNB+) category or distance.';

create table public.pace_groups (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  option_id uuid references public.event_options (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  speed_min_kph numeric(4, 1),
  speed_max_kph numeric(4, 1),
  description text not null default '',
  lead_id uuid references public.members (id) on delete set null,
  sweep_id uuid references public.members (id) on delete set null,
  sort integer not null default 0,
  check (speed_max_kph is null or speed_min_kph is null or speed_max_kph >= speed_min_kph)
);

create index pace_groups_event_idx on public.pace_groups (event_id);

create table public.event_links (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  option_id uuid references public.event_options (id) on delete cascade,
  kind text not null default 'other' check (kind in ('strava', 'ridewithgps', 'other')),
  label text not null default '',
  url text not null check (url ~* '^https?://'),
  sort integer not null default 0
);

create index event_links_event_idx on public.event_links (event_id);

-- ---------------------------------------------------------------------------
-- Consistency checks
-- ---------------------------------------------------------------------------

-- A pace group's distance, and a link's distance, must belong to the same event.
create function public.check_option_same_event()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.option_id is not null and not exists (
    select 1 from public.event_options
    where id = new.option_id and event_id = new.event_id
  ) then
    raise exception 'That distance or category belongs to a different event.';
  end if;
  return new;
end;
$$;

create trigger pace_groups_option_same_event
  before insert or update on public.pace_groups
  for each row execute function public.check_option_same_event();

create trigger event_links_option_same_event
  before insert or update on public.event_links
  for each row execute function public.check_option_same_event();

-- Leads and sweeps on WTFNB+ only events must be WTFNB+ members.
create function public.check_lead_sweep_wtfnb()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select wtfnb_only from public.events where id = new.event_id) then
    if exists (
      select 1 from public.members
      where id in (new.lead_id, new.sweep_id) and not wtfnb
    ) then
      raise exception 'Leads and sweeps on a WTFNB+ only event must be WTFNB+ members.';
    end if;
  end if;
  return new;
end;
$$;

create trigger pace_groups_lead_sweep_wtfnb
  before insert or update on public.pace_groups
  for each row execute function public.check_lead_sweep_wtfnb();

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger events_touch_updated_at
  before update on public.events
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row-level security: members read, admins write
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'disciplines', 'event_series', 'events', 'event_options', 'pace_groups', 'event_links'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format(
      'create policy "Members can see %1$s" on public.%1$I for select to authenticated using (public.is_member())', t);
    execute format(
      'create policy "Admins can add %1$s" on public.%1$I for insert to authenticated with check (public.is_admin())', t);
    execute format(
      'create policy "Admins can change %1$s" on public.%1$I for update to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format(
      'create policy "Admins can delete %1$s" on public.%1$I for delete to authenticated using (public.is_admin())', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Starting discipline list (admins can add more)
-- ---------------------------------------------------------------------------

insert into public.disciplines (name, for_rides, for_races, for_community, obra_name, sort) values
  ('Road', true, true, false, 'Road', 10),
  ('Gravel', true, true, false, 'Gravel', 20),
  ('Mountain', true, true, false, 'Mountain Bike', 30),
  ('Cyclocross (CX)', true, true, false, 'Cyclocross', 40),
  ('Track', true, true, false, 'Track', 50),
  ('E-bike', true, false, false, null, 60),
  ('Bikepacking', true, false, true, null, 70);

insert into public.disciplines (name, parent_id, for_rides, for_races, for_community, obra_name, sort)
select s.name, p.id, p.for_rides, p.for_races, p.for_community, s.obra_name, s.sort
from (values
  ('Road', 'Road race', null, 1),
  ('Road', 'Criterium', 'Criterium', 2),
  ('Road', 'Time trial', 'Time Trial', 3),
  ('Road', 'Stage race', null, 4),
  ('Road', 'Circuit race', null, 5),
  ('Road', 'Hill climb', null, 6),
  ('Road', 'Gran fondo', 'Gran Fondo', 7),
  ('Gravel', 'Gravel race', null, 1),
  ('Gravel', 'Gran fondo', null, 2),
  ('Mountain', 'XC', null, 1),
  ('Mountain', 'Short track', 'Short Track', 2),
  ('Mountain', 'Downhill', 'Downhill', 3),
  ('Mountain', 'Enduro', null, 4),
  ('Mountain', 'Super D', 'Super D', 5),
  ('Track', 'Sprint', null, 1),
  ('Track', 'Keirin', null, 2),
  ('Track', 'Points race', null, 3),
  ('Track', 'Scratch', null, 4),
  ('Track', 'Pursuit', null, 5),
  ('Track', 'Omnium', null, 6),
  ('E-bike', 'Social ride', null, 1),
  ('Bikepacking', 'Overnight', null, 1),
  ('Bikepacking', 'Multi-day', null, 2)
) as s (parent, name, obra_name, sort)
join public.disciplines p on p.name = s.parent and p.parent_id is null;
