-- Admins can add people who came to a past event, at any time after it. They
-- can take back what an admin added, but never change what members said themselves.

alter table public.attendance add column added_by uuid references public.members (id) on delete set null;
comment on column public.attendance.added_by is 'The admin who added them. Empty once the member has answered themselves.';

create or replace function public.attendance_keep_raters()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not new.attended and (
    exists (select 1 from public.event_ratings where event_id = new.event_id and member_id = new.member_id)
    or exists (select 1 from public.lead_ratings where event_id = new.event_id and member_id = new.member_id)
  ) then
    raise exception 'You rated this event, so you were there.';
  end if;
  -- Once someone answers themselves, it's their answer.
  if tg_op = 'UPDATE' and new.member_id = auth.uid() then
    new.added_by := null;
  end if;
  return new;
end;
$$;

create function public.admin_update_attendance(event uuid, add_people uuid[], remove_people uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ev public.events;
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'Only admins can do this.' using errcode = '42501';
  end if;
  select * into ev from public.events where id = event;
  if ev.id is null then
    raise exception 'This event no longer exists.';
  end if;
  if ev.canceled_at is not null then
    raise exception 'This event was canceled.';
  end if;
  if public.event_end(ev.starts_at, ev.ends_at) > now() then
    raise exception 'You can add people once the event is over.';
  end if;
  if exists (
    select 1 from unnest(add_people) as p (id)
    left join public.members m on m.id = p.id
    where m.id is null or m.removed_at is not null
      or (ev.wtfnb_only and not m.wtfnb)
      or (ev.audience = 'admins' and m.role <> 'admin')
  ) then
    raise exception 'Someone you chose can''t be added to this event. Reload the page and try again.';
  end if;

  delete from public.attendance
  where event_id = ev.id and member_id = any (remove_people) and added_by is not null and attended;
  -- Whatever a member already said stays.
  insert into public.attendance (event_id, member_id, attended, added_by)
  select distinct ev.id, p.id, true, auth.uid() from unnest(add_people) as p (id)
  on conflict (event_id, member_id) do nothing;
end;
$$;

revoke execute on function public.admin_update_attendance(uuid, uuid[], uuid[]) from public, anon;
grant execute on function public.admin_update_attendance(uuid, uuid[], uuid[]) to authenticated;
