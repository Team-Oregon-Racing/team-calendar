-- Racers can say they're going before they've registered: "going" now sits
-- between "considering" (maybe) and "registered" (signed up on the race
-- website). Everything else in this function is as it was.

create or replace function public.check_rsvp()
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
$$;
