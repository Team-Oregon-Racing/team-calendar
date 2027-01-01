-- One spot each: nobody leads two pace groups of an event, or both leads and
-- sweeps it, since they can't ride in two places at once.

-- Checked when everything is saved, so two people can swap spots.
create function public.check_one_spot_each() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  who text;
begin
  select coalesce(nullif(m.full_name, ''), 'Someone') into who
  from public.pace_groups g
  cross join lateral (values (g.lead_id), (g.sweep_id)) as s (id)
  join public.members m on m.id = s.id
  where g.event_id = new.event_id and s.id in (new.lead_id, new.sweep_id)
  group by m.id, m.full_name
  having count(*) > 1
  limit 1;
  if who is not null then
    raise exception '% already has a spot on this event. Each person can lead or sweep only one group.', who;
  end if;
  return null;
end;
$$;
revoke execute on function public.check_one_spot_each() from public, anon, authenticated;

create constraint trigger pace_groups_one_spot_each
  after insert or update of lead_id, sweep_id on public.pace_groups
  deferrable initially deferred
  for each row execute function public.check_one_spot_each();

-- Saves several leads and sweeps together: all of them, or none. Row-level
-- security and the other rules on pace groups still apply. Each change is
-- (group_id, role, was, now), and only goes through if the spot is still as
-- the admin saw it, so two admins don't undo each other.
create function public.save_leads(changes jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  c record;
  saved uuid;
begin
  for c in select * from jsonb_to_recordset(changes) as x (group_id uuid, role text, was uuid, now uuid) loop
    if c.role = 'lead' then
      update public.pace_groups set lead_id = c.now
        where id = c.group_id and lead_id is not distinct from c.was returning lead_id into saved;
    else
      update public.pace_groups set sweep_id = c.now
        where id = c.group_id and sweep_id is not distinct from c.was returning sweep_id into saved;
    end if;
    if not found then
      raise exception 'Someone changed this in the meantime. Reload the page to see who''s assigned now.';
    end if;
    -- Other clubs' rides have their leads left out.
    if saved is distinct from c.now then
      raise exception 'Only rides and runs organized by Team Oregon can have a lead and sweep.';
    end if;
  end loop;
end;
$$;
revoke execute on function public.save_leads(jsonb) from public, anon;
grant execute on function public.save_leads(jsonb) to authenticated;

-- As before, and not for someone who already has a spot.
create or replace function public.offer_to_lead(pace_group uuid, as_role text, message text DEFAULT ''::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  spot public.pace_groups;
  ev public.events;
begin
  if not coalesce(public.is_member(), false) then
    raise exception 'Only members can volunteer.' using errcode = '42501';
  end if;
  if as_role is null or as_role not in ('lead', 'sweep') then
    raise exception 'Choose lead or sweep.';
  end if;
  select * into spot from public.pace_groups where id = pace_group for update;
  select * into ev from public.events where id = spot.event_id;
  if ev.id is null or (ev.audience = 'admins' and not public.is_admin()) then
    raise exception 'This event no longer exists.';
  end if;
  if ev.type not in ('ride', 'run') or not public.organized_by_team(ev.id) then
    raise exception 'Only rides and runs organized by Team Oregon have a lead and sweep.';
  end if;
  if ev.canceled_at is not null then
    raise exception 'This event has been canceled.';
  end if;
  if ev.starts_at <= now() then
    raise exception 'This event has already started.';
  end if;
  if ev.wtfnb_only and not exists (select 1 from public.members where id = me and wtfnb) then
    raise exception 'This event is WTFNB+ only.';
  end if;
  if exists (select 1 from public.pace_groups g where g.event_id = ev.id and me in (g.lead_id, g.sweep_id)) then
    raise exception 'You already lead or sweep on this event.';
  end if;
  if (case as_role when 'lead' then spot.lead_id else spot.sweep_id end) is not null then
    raise exception 'Someone already has this spot. Reload the page to see who.';
  end if;
  if exists (select 1 from public.lead_offers
      where pace_group_id = spot.id and role = as_role and member_id = me and status = 'declined') then
    raise exception 'An admin has already answered your offer for this spot.';
  end if;

  insert into public.lead_offers (pace_group_id, role, member_id, note)
  values (spot.id, as_role, me, trim(coalesce(message, '')))
  on conflict (pace_group_id, role, member_id) do update
    set note = excluded.note, status = 'waiting', reply = '', decided_by = null, decided_at = null, created_at = now();
end;
$function$;

-- As before, and their other offers on the event go too.
create or replace function public.close_lead_offers()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.lead_offers o
    set status = case when o.member_id = s.who then 'accepted' else 'filled' end,
      decided_by = auth.uid(), decided_at = now()
    from (values ('lead', new.lead_id), ('sweep', new.sweep_id)) as s (role, who)
    where o.pace_group_id = new.id and o.role = s.role and o.status = 'waiting' and s.who is not null;
  -- Whoever got a spot can't take another, so their other offers here go.
  delete from public.lead_offers o using public.pace_groups g
    where g.id = o.pace_group_id and g.event_id = new.event_id
      and o.status = 'waiting' and o.member_id in (new.lead_id, new.sweep_id);
  return null;
end;
$function$;

-- As before, with "admin only" as the app says it.
create or replace function public.check_lead_sweep_wtfnb()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if (select wtfnb_only from public.events where id = new.event_id) then
    if exists (
      select 1 from public.members
      where id in (new.lead_id, new.sweep_id) and not wtfnb
    ) then
      raise exception 'Leads and sweeps on a WTFNB+ only event must be WTFNB+ members.';
    end if;
  end if;
  if (select audience from public.events where id = new.event_id) = 'admins' then
    if exists (
      select 1 from public.members
      where id in (new.lead_id, new.sweep_id) and (role <> 'admin' or removed_at is not null)
    ) then
      raise exception 'Leads and sweeps on an admin only event must be admins.';
    end if;
  end if;
  return new;
end;
$function$;
