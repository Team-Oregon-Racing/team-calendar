-- Reviewing possible duplicates: "Keep OBRA's version".
--
-- The other choices already exist: admin_link_obra keeps the hand-entered
-- event, and events.not_duplicate_of remembers a pair an admin kept both of.
--
-- This one keeps the imported race as it is, moves over replies made on the
-- hand-entered event, and deletes that event with its details.

create function public.admin_keep_obra(p_manual uuid, p_obra uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  mine public.events;
  copy public.events;
begin
  if not public.is_admin() then
    raise exception 'Only admins can change events.';
  end if;
  select * into mine from public.events where id = p_manual and source = 'manual' for update;
  select * into copy from public.events where id = p_obra and source = 'obra' for update;
  if mine.id is null or copy.id is null then
    raise exception 'One of these events has changed. Reload the page and try again.';
  end if;
  if mine.type <> copy.type and exists (select 1 from public.rsvps where event_id = mine.id) then
    raise exception 'Members have already replied to the event you entered, and the two are different kinds of event. Make them the same kind first.';
  end if;

  -- Move replies, unless the member already replied to the one we keep.
  -- Categories, distances and pace groups go with the deleted event.
  delete from public.rsvp_categories c using public.rsvps r
  where r.id = c.rsvp_id and r.event_id = mine.id;
  update public.rsvps r set event_id = copy.id, option_id = null, pace_group_id = null
  where r.event_id = mine.id
    and not exists (select 1 from public.rsvps o where o.event_id = copy.id and o.member_id = r.member_id);

  delete from public.events where id = mine.id;
end;
$$;

revoke execute on function public.admin_keep_obra(uuid, uuid) from public, anon;
grant execute on function public.admin_keep_obra(uuid, uuid) to authenticated;
