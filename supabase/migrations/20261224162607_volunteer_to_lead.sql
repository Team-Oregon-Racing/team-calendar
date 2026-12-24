-- Members volunteer to lead or sweep. An offer waits until an admin says yes
-- or no. However a spot gets filled (from the offer, the leads drawer or the
-- event form), the other offers for it close by themselves.

create table public.lead_offers (
  id uuid primary key default gen_random_uuid(),
  pace_group_id uuid not null references public.pace_groups (id) on delete cascade,
  role text not null check (role in ('lead', 'sweep')),
  member_id uuid not null references public.members (id) on delete cascade,
  note text not null default '' check (length(note) <= 500),
  -- "filled" means someone else got the spot.
  status text not null default 'waiting' check (status in ('waiting', 'accepted', 'declined', 'filled')),
  reply text not null default '' check (length(reply) <= 500),
  decided_by uuid references public.members (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  unique (pace_group_id, role, member_id)
);
create index lead_offers_member_idx on public.lead_offers (member_id);
alter table public.lead_offers enable row level security;
revoke all on public.lead_offers from anon, authenticated;
grant select, delete on public.lead_offers to authenticated;

create policy "Members can see their own offers, admins all" on public.lead_offers
  for select to authenticated
  using ((select public.is_member()) and (member_id = (select auth.uid()) or (select public.is_admin())));
create policy "Members can take back their own waiting offers" on public.lead_offers
  for delete to authenticated
  using ((select public.is_member()) and member_id = (select auth.uid()) and status = 'waiting');

-- Offering and answering only happen through these two functions.
create function public.offer_to_lead(pace_group uuid, as_role text, message text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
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
$$;

create function public.admin_answer_offer(offer uuid, accept boolean, message text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.lead_offers;
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'Only admins can answer offers.' using errcode = '42501';
  end if;
  select * into o from public.lead_offers where id = offer for update;
  if o.id is null or o.status <> 'waiting' then
    raise exception 'This offer was already answered or taken back.';
  end if;

  if not accept then
    update public.lead_offers
      set status = 'declined', reply = trim(coalesce(message, '')), decided_by = auth.uid(), decided_at = now()
      where id = o.id;
    return;
  end if;

  -- Signs them up as going, and settles this and the other offers (see close_lead_offers).
  if o.role = 'lead' then
    update public.pace_groups set lead_id = o.member_id where id = o.pace_group_id and lead_id is null;
  else
    update public.pace_groups set sweep_id = o.member_id where id = o.pace_group_id and sweep_id is null;
  end if;
  if not exists (select 1 from public.lead_offers where id = o.id and status = 'accepted') then
    raise exception 'This spot can''t be filled any more. Reload the page to see why.';
  end if;
end;
$$;

create function public.close_lead_offers()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.lead_offers o
    set status = case when o.member_id = s.who then 'accepted' else 'filled' end,
      decided_by = auth.uid(), decided_at = now()
    from (values ('lead', new.lead_id), ('sweep', new.sweep_id)) as s (role, who)
    where o.pace_group_id = new.id and o.role = s.role and o.status = 'waiting' and s.who is not null;
  return null;
end;
$$;
create trigger pace_groups_close_offers
  after update of lead_id, sweep_id on public.pace_groups
  for each row execute function public.close_lead_offers();

-- Saying "not going" takes back an offer that's still waiting.
create function public.withdraw_lead_offers()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.lead_offers o using public.pace_groups g
    where g.id = o.pace_group_id and g.event_id = new.event_id
      and o.member_id = new.member_id and o.status = 'waiting';
  return null;
end;
$$;
create trigger rsvps_withdraw_offers
  after insert or update of response on public.rsvps
  for each row when (new.response = 'not_going') execute function public.withdraw_lead_offers();

revoke execute on function public.close_lead_offers(), public.withdraw_lead_offers() from public, anon, authenticated;
revoke execute on function public.offer_to_lead(uuid, text, text), public.admin_answer_offer(uuid, boolean, text) from public, anon;
grant execute on function public.offer_to_lead(uuid, text, text), public.admin_answer_offer(uuid, boolean, text) to authenticated;
