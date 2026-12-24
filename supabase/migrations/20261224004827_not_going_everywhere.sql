-- "Not going" for every kind of event, and leads and sweeps who can't come.
--
-- 1. Rides and races accept "not going" too. check_rsvp is replaced; everything
--    else in it is the same as in the admin_only_events migration.
-- 2. A lead or sweep who says they're not going, or takes back their reply, is
--    taken off the pace group. It remembers who stepped down, so admins can see
--    the spot needs someone.
-- 3. Saving an event no longer sets a lead's or sweep's "maybe" back to "going":
--    only being newly assigned signs someone up.

alter table public.pace_groups
  add column lead_out_id uuid references public.members (id) on delete set null,
  add column sweep_out_id uuid references public.members (id) on delete set null;
comment on column public.pace_groups.lead_out_id is 'Who stepped down as lead, until someone new is assigned.';
comment on column public.pace_groups.sweep_out_id is 'Who stepped down as sweep, until someone new is assigned.';

CREATE OR REPLACE FUNCTION public.check_rsvp()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  ev public.events;
begin
  select * into ev from public.events where id = new.event_id;

  if ev.audience = 'admins' and tg_op = 'INSERT' and not exists (
    select 1 from public.members where id = new.member_id and role = 'admin' and removed_at is null
  ) then
    raise exception 'This event is for admins only.';
  end if;

  if ev.canceled_at is not null and tg_op = 'INSERT' then
    raise exception 'This event has been canceled.';
  end if;

  if ev.wtfnb_only and not exists (
    select 1 from public.members where id = new.member_id and wtfnb
  ) then
    raise exception 'This event is WTFNB+ only.';
  end if;

  if ev.type = 'ride' then
    if new.response not in ('going', 'maybe', 'not_going') then
      raise exception 'Ride RSVPs are going, maybe or not going.';
    end if;
    if new.response = 'not_going' then
      new.option_id := null;
      new.pace_group_id := null;
    end if;
    new.racing := false;
    new.volunteering := false;
    new.spectating := false;
    new.volunteer_note := null;

  elsif ev.type = 'race' and new.response <> 'not_going' then
    if not (new.racing or new.volunteering or new.spectating) then
      raise exception 'Pick racing, volunteering or spectating.';
    end if;
    if new.racing and new.response not in ('registered', 'going', 'considering') then
      raise exception 'Racers are registered, going or considering.';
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
$function$;

-- Assigning someone new fills the spot.
create function public.fill_lead_sweep_spot()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.lead_id is not null then new.lead_out_id := null; end if;
  if new.sweep_id is not null then new.sweep_out_id := null; end if;
  return new;
end;
$$;
revoke execute on function public.fill_lead_sweep_spot() from public, anon, authenticated;
create trigger pace_groups_fill_spot
  before insert or update on public.pace_groups
  for each row execute function public.fill_lead_sweep_spot();

create or replace function public.rsvp_assigned_lead_sweep()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  who uuid;
begin
  foreach who in array array[
    case when tg_op = 'INSERT' or new.lead_id is distinct from old.lead_id then new.lead_id end,
    case when tg_op = 'INSERT' or new.sweep_id is distinct from old.sweep_id then new.sweep_id end
  ] loop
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

create function public.step_down_lead_sweep()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  reply public.rsvps;
begin
  if tg_op = 'DELETE' then
    reply := old;
    -- The whole event or member is being deleted: nothing to hand over.
    if not exists (select 1 from public.events where id = old.event_id)
      or not exists (select 1 from public.members where id = old.member_id) then
      return null;
    end if;
  else
    reply := new;
  end if;
  update public.pace_groups set lead_out_id = lead_id, lead_id = null
    where event_id = reply.event_id and lead_id = reply.member_id;
  update public.pace_groups set sweep_out_id = sweep_id, sweep_id = null
    where event_id = reply.event_id and sweep_id = reply.member_id;
  return null;
end;
$$;
revoke execute on function public.step_down_lead_sweep() from public, anon, authenticated;

create trigger rsvps_step_down
  after insert or update of response on public.rsvps
  for each row when (new.response = 'not_going') execute function public.step_down_lead_sweep();
create trigger rsvps_step_down_removed
  after delete on public.rsvps
  for each row execute function public.step_down_lead_sweep();
