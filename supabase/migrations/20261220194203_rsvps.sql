-- RSVPs: one per member per event.
--
-- Rules, in plain words:
-- * Group rides: going or maybe; a distance and pace group are optional.
-- * Races: any mix of racing, volunteering and spectating (at least one).
--   Racers are registered or considering and can enter several categories.
--   Volunteers and spectators are going or maybe.
-- * Community and off-bike events: going, maybe or not going.
-- * Only WTFNB+ members can RSVP to a WTFNB+ only event.
-- * No new RSVPs on canceled events.
-- * Everyone signed in can see rosters. Members change only their own RSVP;
--   admins can change anyone's.
-- * Assigning a lead or sweep RSVPs them as going in that pace group.

create table public.rsvps (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  response text not null
    check (response in ('going', 'maybe', 'not_going', 'registered', 'considering')),
  option_id uuid references public.event_options (id) on delete set null,
  pace_group_id uuid references public.pace_groups (id) on delete set null,
  racing boolean not null default false,
  volunteering boolean not null default false,
  spectating boolean not null default false,
  volunteer_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, member_id)
);

create index rsvps_member_idx on public.rsvps (member_id);

-- Race categories a racer has entered (several allowed, e.g. an omnium).
create table public.rsvp_categories (
  rsvp_id uuid not null references public.rsvps (id) on delete cascade,
  option_id uuid not null references public.event_options (id) on delete cascade,
  primary key (rsvp_id, option_id)
);

-- ---------------------------------------------------------------------------
-- RSVP rules
-- ---------------------------------------------------------------------------

create function public.check_rsvp()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ev public.events;
begin
  select * into ev from public.events where id = new.event_id;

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
    if new.racing and new.response not in ('registered', 'considering') then
      raise exception 'Racers are registered or considering.';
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
$$;

create trigger rsvps_check
  before insert or update on public.rsvps
  for each row execute function public.check_rsvp();

create function public.check_rsvp_category()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.rsvps r
    join public.event_options o on o.event_id = r.event_id
    where r.id = new.rsvp_id and o.id = new.option_id and r.racing
  ) then
    raise exception 'Categories can only be picked by racers, from this race.';
  end if;
  return new;
end;
$$;

create trigger rsvp_categories_check
  before insert or update on public.rsvp_categories
  for each row execute function public.check_rsvp_category();

-- Assigning a lead or sweep RSVPs them as going in that pace group.
create function public.rsvp_assigned_lead_sweep()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  who uuid;
begin
  foreach who in array array[new.lead_id, new.sweep_id] loop
    if who is not null then
      insert into public.rsvps (event_id, member_id, response, pace_group_id)
      values (new.event_id, who, 'going', new.id)
      on conflict (event_id, member_id) do update
        set response = 'going', pace_group_id = excluded.pace_group_id;
    end if;
  end loop;
  return new;
end;
$$;

create trigger pace_groups_rsvp_lead_sweep
  after insert or update of lead_id, sweep_id on public.pace_groups
  for each row execute function public.rsvp_assigned_lead_sweep();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.rsvps enable row level security;
alter table public.rsvp_categories enable row level security;
revoke all on public.rsvps, public.rsvp_categories from anon;

create policy "Members can see RSVPs"
  on public.rsvps for select to authenticated
  using (public.is_member());

create policy "Members can RSVP for themselves"
  on public.rsvps for insert to authenticated
  with check (
    public.is_member()
    and (member_id = (select auth.uid()) or public.is_admin())
  );

create policy "Members can change their own RSVP"
  on public.rsvps for update to authenticated
  using (
    public.is_member()
    and (member_id = (select auth.uid()) or public.is_admin())
  )
  with check (member_id = (select auth.uid()) or public.is_admin());

create policy "Members can remove their own RSVP"
  on public.rsvps for delete to authenticated
  using (
    public.is_member()
    and (member_id = (select auth.uid()) or public.is_admin())
  );

create policy "Members can see race categories"
  on public.rsvp_categories for select to authenticated
  using (public.is_member());

create policy "Members can pick their own race categories"
  on public.rsvp_categories for insert to authenticated
  with check (
    public.is_member() and exists (
      select 1 from public.rsvps r
      where r.id = rsvp_id
        and (r.member_id = (select auth.uid()) or public.is_admin())
    )
  );

create policy "Members can remove their own race categories"
  on public.rsvp_categories for delete to authenticated
  using (
    public.is_member() and exists (
      select 1 from public.rsvps r
      where r.id = rsvp_id
        and (r.member_id = (select auth.uid()) or public.is_admin())
    )
  );
