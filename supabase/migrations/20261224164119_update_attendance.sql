-- After an event, members can say whether they made it, and change that until
-- ratings close, 14 days later. Rating an event says you were there, so someone
-- who rated can't then say they weren't.

create function public.attendance_keep_raters()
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
  return new;
end;
$$;
revoke execute on function public.attendance_keep_raters() from public, anon, authenticated;

create trigger attendance_keep_raters before insert or update on public.attendance
  for each row execute function public.attendance_keep_raters();

create function public.set_attendance(event uuid, was_there boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  ev public.events;
begin
  if not coalesce(public.is_member(), false) then
    raise exception 'Only members can do this.' using errcode = '42501';
  end if;
  select * into ev from public.events where id = event;
  if ev.id is null or (ev.audience = 'admins' and not public.is_admin()) then
    raise exception 'This event no longer exists.';
  end if;
  if ev.canceled_at is not null then
    raise exception 'This event was canceled.';
  end if;
  if public.event_end(ev.starts_at, ev.ends_at) > now() then
    raise exception 'This event isn''t over yet. Change your reply instead.';
  end if;
  if public.event_end(ev.starts_at, ev.ends_at) < now() - interval '14 days' then
    raise exception 'This can only be changed for 14 days after an event.';
  end if;
  if ev.wtfnb_only and not exists (select 1 from public.members where id = me and wtfnb) then
    raise exception 'This event was WTFNB+ only.';
  end if;
  if was_there is null then
    raise exception 'Say whether you were there.';
  end if;

  insert into public.attendance (event_id, member_id, attended) values (ev.id, me, was_there)
  on conflict (event_id, member_id) do update set attended = excluded.attended, updated_at = now();
end;
$$;

-- Who said they'd come but couldn't make it, so lists can leave them out.
create function public.event_absent(event uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.member_id
  from public.attendance a
  join public.events e on e.id = a.event_id
  join public.rsvps r on r.event_id = a.event_id and r.member_id = a.member_id and r.response <> 'not_going'
  where a.event_id = event and not a.attended
    and public.is_member() and (e.audience is distinct from 'admins' or public.is_admin());
$$;

-- Who was there without having said they'd come, so lists can add them. Not
-- everyone who answered: that would hint at who rated.
create function public.event_came_too(event uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.member_id
  from public.attendance a
  join public.events e on e.id = a.event_id
  where a.event_id = event and a.attended
    and not exists (select 1 from public.rsvps r
      where r.event_id = a.event_id and r.member_id = a.member_id and r.response in ('going', 'registered'))
    and public.is_member() and (e.audience is distinct from 'admins' or public.is_admin());
$$;

revoke execute on function public.set_attendance(uuid, boolean), public.event_absent(uuid), public.event_came_too(uuid)
  from public, anon;
grant execute on function public.set_attendance(uuid, boolean), public.event_absent(uuid), public.event_came_too(uuid)
  to authenticated;
