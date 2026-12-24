-- Once an event is over, admins can change only its title, description, links,
-- attendees, and who led and swept. The rest is a record of what happened.
--
-- An event added after it took place can still be changed, or a mistake in it
-- could never be put right. The OBRA sync isn't held back by any of this, and
-- neither is what the database changes by itself (such as a deleted organizer).

-- The same rule as eventLocked in lib/format.ts.
create function public.event_locked(starts timestamptz, ends timestamptz, created timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  select public.event_end(starts, ends) < now() and created < public.event_end(starts, ends);
$$;

-- Whether a trigger was set off by someone using the app, not by the sync or another change.
create function public.changed_by_person()
returns boolean
language sql
stable
set search_path = ''
as $$
  select auth.uid() is not null and coalesce(current_setting('app.obra_sync', true), '') <> 'on';
$$;

create function public.lock_past_event()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  -- What can change, and what the app keeps track of by itself.
  free constant text[] := array['title', 'description', 'updated_at', 'pinned_fields', 'synced_at', 'sync_flag',
    'obra_values', 'date_changed_at', 'moved_from'];
begin
  if pg_trigger_depth() > 1 or not public.changed_by_person() then
    return coalesce(new, old);
  end if;
  if public.event_locked(old.starts_at, old.ends_at, old.created_at) then
    if tg_op = 'DELETE' then
      raise exception 'This event is over, so it can''t be deleted.';
    end if;
    if to_jsonb(new) - free is distinct from to_jsonb(old) - free then
      raise exception 'This event is over. Only its title, description, links, attendees, lead and sweep can change.';
    end if;
  elsif tg_op = 'UPDATE' and public.event_end(old.starts_at, old.ends_at) >= now()
      and public.event_end(new.starts_at, new.ends_at) < now() then
    raise exception 'That date has already passed. Choose a date that''s still to come.';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger events_lock_past before update or delete on public.events
  for each row execute function public.lock_past_event();

-- Its distances and pace groups stay as they were, apart from who led and swept.
create function public.lock_past_event_parts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  leads constant text[] := array['lead_id', 'sweep_id', 'lead_out_id', 'sweep_out_id'];
begin
  if pg_trigger_depth() > 1 or not public.changed_by_person() then
    return coalesce(new, old);
  end if;
  if tg_op = 'UPDATE' and to_jsonb(new) - leads is not distinct from to_jsonb(old) - leads then
    return new;
  end if;
  if exists (
    select 1 from public.events e
    where e.id in (new.event_id, old.event_id) and public.event_locked(e.starts_at, e.ends_at, e.created_at)
  ) then
    raise exception 'This event is over, so its distances and pace groups can''t change.';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger pace_groups_lock_past before insert or update or delete on public.pace_groups
  for each row execute function public.lock_past_event_parts();
create trigger event_options_lock_past before insert or update or delete on public.event_options
  for each row execute function public.lock_past_event_parts();

-- Saves the short form for a past event. `links` is a list like
-- [{"id": "…", "label": "Photos", "url": "https://…"}], for the whole event.
create function public.admin_update_past_event(event uuid, new_title text, new_description text, links jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'Only admins can change events.' using errcode = '42501';
  end if;
  if trim(coalesce(new_title, '')) = '' then
    raise exception 'Please enter a title.';
  end if;
  update public.events set title = trim(new_title), description = trim(coalesce(new_description, '')) where id = event;
  if not found then
    raise exception 'This event no longer exists.';
  end if;

  delete from public.event_links l
  where l.event_id = event and l.option_id is null
    and l.id::text not in (select coalesce(x->>'id', '') from jsonb_array_elements(links) x);
  update public.event_links l set label = trim(x.item->>'label'), url = x.item->>'url', sort = x.place
  from jsonb_array_elements(links) with ordinality as x (item, place)
  where l.event_id = event and l.option_id is null and l.id::text = x.item->>'id';
  insert into public.event_links (event_id, kind, label, url, sort)
  select event, 'other', trim(x.item->>'label'), x.item->>'url', x.place
  from jsonb_array_elements(links) with ordinality as x (item, place)
  where coalesce(x.item->>'id', '') = '';
end;
$$;

-- The lock runs as whoever is saving, so they need these. They only compare dates.
revoke execute on function public.event_locked(timestamptz, timestamptz, timestamptz), public.changed_by_person() from public, anon;
grant execute on function public.event_end(timestamptz, timestamptz),
  public.event_locked(timestamptz, timestamptz, timestamptz), public.changed_by_person() to authenticated, service_role;
revoke execute on function public.lock_past_event(), public.lock_past_event_parts(),
  public.admin_update_past_event(uuid, text, text, jsonb) from public, anon;
grant execute on function public.admin_update_past_event(uuid, text, text, jsonb) to authenticated;

-- Ratings count only for people who are down as the lead or sweep. If an admin
-- corrects who led, the ratings of whoever was listed by mistake stop counting.
create function public.counted_lead_ratings()
returns setof public.lead_ratings
language sql
stable
security definer
set search_path = ''
as $$
  select r.* from public.lead_ratings r
  where exists (select 1 from public.pace_groups g
    where g.event_id = r.event_id and r.rated_id in (g.lead_id, g.sweep_id));
$$;
-- Only for the functions below: it says who rated.
revoke execute on function public.counted_lead_ratings() from public, anon, authenticated;

create or replace function public.lead_rating(member uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when count(*) = 0 then null
    when count(distinct r.member_id) < 3 and member = auth.uid() then jsonb_build_object('ready', false)
    else jsonb_build_object(
      'ready', true,
      'people', count(distinct r.member_id),
      'stars', round(avg(r.stars), 1),
      'praise', (select coalesce(jsonb_object_agg(p.kind, p.votes), '{}') from (
        select k.kind, count(*) as votes from public.counted_lead_ratings() x, unnest(x.praise) as k (kind)
        where x.rated_id = member group by k.kind) p),
      'comments', coalesce(jsonb_agg(r.comment order by md5(r.comment)) filter (where r.comment <> ''), '[]')
    )
  end
  from public.counted_lead_ratings() r
  where r.rated_id = member and public.is_member() and (member = auth.uid() or public.is_admin());
$$;

create or replace function public.lead_titles(members uuid[])
returns table (member_id uuid, praise text, votes integer)
language sql
stable
security definer
set search_path = ''
as $$
  select r.rated_id, k.kind, count(distinct r.member_id)::integer
  from public.counted_lead_ratings() r, unnest(r.praise) as k (kind)
  where public.is_member() and r.rated_id = any (members)
    and (select avg(a.stars) from public.counted_lead_ratings() a where a.rated_id = r.rated_id) >= 4.5
  group by r.rated_id, k.kind
  having count(distinct r.member_id) >= 3
  order by 1, 3 desc, 2;
$$;
