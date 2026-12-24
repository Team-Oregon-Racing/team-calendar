-- After an event: whether you were there, how it was, how the lead and sweep
-- did, and private notes.
--
-- Ratings are anonymous. Row-level security lets members read only the ratings
-- they gave themselves, and that goes for admins too. Everything else is read
-- through the functions below, which never say who rated or when.

create table public.attendance (
  event_id uuid not null references public.events (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  attended boolean not null,
  updated_at timestamptz not null default now(),
  primary key (event_id, member_id)
);

create table public.event_ratings (
  event_id uuid not null references public.events (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  stars integer check (stars between 1 and 5),
  -- How spicy it really was. Rides and runs only.
  spice integer check (spice between 1 and 3),
  comment text not null default '' check (length(comment) <= 1000),
  primary key (event_id, member_id)
);

create table public.lead_ratings (
  event_id uuid not null references public.events (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  rated_id uuid not null references public.members (id) on delete cascade,
  stars integer not null check (stars between 1 and 5),
  praise text[] not null default '{}'
    check (praise <@ array['together', 'spice', 'welcome', 'cafe', 'route', 'pace']),
  comment text not null default '' check (length(comment) <= 1000),
  primary key (event_id, member_id, rated_id),
  check (member_id <> rated_id)
);
create index lead_ratings_rated_idx on public.lead_ratings (rated_id);

create table public.event_notes (
  event_id uuid not null references public.events (id) on delete cascade,
  member_id uuid not null default auth.uid() references public.members (id) on delete cascade,
  note text not null check (length(trim(note)) between 1 and 5000),
  updated_at timestamptz not null default now(),
  primary key (event_id, member_id)
);
comment on table public.event_notes is 'Private: only the member who wrote it can read it.';

alter table public.attendance enable row level security;
alter table public.event_ratings enable row level security;
alter table public.lead_ratings enable row level security;
alter table public.event_notes enable row level security;
revoke all on public.attendance, public.event_ratings, public.lead_ratings, public.event_notes from anon, authenticated;
grant select on public.attendance, public.event_ratings, public.lead_ratings to authenticated;
grant select, insert, update, delete on public.event_notes to authenticated;

create policy "Members can see their own attendance, admins all" on public.attendance
  for select to authenticated
  using ((select public.is_member()) and (member_id = (select auth.uid()) or (select public.is_admin())));
create policy "Members can see only the ratings they gave" on public.event_ratings
  for select to authenticated using ((select public.is_member()) and member_id = (select auth.uid()));
create policy "Members can see only the lead ratings they gave" on public.lead_ratings
  for select to authenticated using ((select public.is_member()) and member_id = (select auth.uid()));
create policy "Members keep their own private notes" on public.event_notes
  for all to authenticated
  using ((select public.is_member()) and member_id = (select auth.uid()))
  with check ((select public.is_member()) and member_id = (select auth.uid())
    and exists (select 1 from public.events e where e.id = event_id));

-- When an event counts as over. The same rule as eventEnd in lib/format.ts.
create function public.event_end(starts timestamptz, ends timestamptz)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select case
    when ends is not null then ends
    when (starts at time zone 'America/Los_Angeles')::time = '00:00'
      then ((starts at time zone 'America/Los_Angeles')::date + 1)::timestamp at time zone 'America/Los_Angeles'
    else starts + interval '4 hours'
  end;
$$;

-- Saves everything a member says about a past event, replacing what they said
-- before. `leads` is a list like [{"id": "…", "stars": 5, "praise": ["route"], "comment": ""}].
create function public.save_feedback(
  event uuid, was_there boolean, event_stars integer default null, event_spice integer default null,
  event_comment text default '', leads jsonb default '[]'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  ev public.events;
  over timestamptz;
  item jsonb;
begin
  if not coalesce(public.is_member(), false) then
    raise exception 'Only members can rate events.' using errcode = '42501';
  end if;
  select * into ev from public.events where id = event;
  if ev.id is null or (ev.audience = 'admins' and not public.is_admin()) then
    raise exception 'This event no longer exists.';
  end if;
  if ev.canceled_at is not null then
    raise exception 'This event was canceled.';
  end if;
  over := public.event_end(ev.starts_at, ev.ends_at);
  if over > now() then
    raise exception 'You can rate this once it''s over.';
  end if;
  if over < now() - interval '14 days' then
    raise exception 'Ratings close 14 days after an event.';
  end if;
  if ev.wtfnb_only and not exists (select 1 from public.members where id = me and wtfnb) then
    raise exception 'This event was WTFNB+ only.';
  end if;
  if was_there is null then
    raise exception 'Say whether you were there.';
  end if;

  insert into public.attendance (event_id, member_id, attended) values (ev.id, me, was_there)
  on conflict (event_id, member_id) do update set attended = excluded.attended, updated_at = now();
  delete from public.event_ratings where event_id = ev.id and member_id = me;
  delete from public.lead_ratings where event_id = ev.id and member_id = me;
  if not was_there then return; end if;

  if ev.type not in ('ride', 'run') then event_spice := null; end if;
  event_comment := trim(coalesce(event_comment, ''));
  if event_stars is not null or event_spice is not null or event_comment <> '' then
    insert into public.event_ratings (event_id, member_id, stars, spice, comment)
    values (ev.id, me, event_stars, event_spice, event_comment);
  end if;

  for item in select * from jsonb_array_elements(coalesce(leads, '[]')) loop
    if (item->>'id')::uuid = me then
      raise exception 'You can''t rate yourself.';
    end if;
    if not exists (select 1 from public.pace_groups
        where event_id = ev.id and (item->>'id')::uuid in (lead_id, sweep_id)) then
      raise exception 'You can only rate people who led or swept this event.';
    end if;
    insert into public.lead_ratings (event_id, member_id, rated_id, stars, praise, comment)
    values (ev.id, me, (item->>'id')::uuid, (item->>'stars')::integer,
      array(select distinct jsonb_array_elements_text(coalesce(item->'praise', '[]'))),
      trim(coalesce(item->>'comment', '')));
  end loop;
end;
$$;

-- An event's average, for everyone who can see the event. With fewer than 3
-- ratings, only admins get the numbers, so nobody can work out who said what.
create function public.event_rating(event uuid)
returns table (ratings integer, stars numeric, spice numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select count(r.stars)::integer,
    case when count(r.stars) >= 3 or public.is_admin() then round(avg(r.stars), 1) end,
    case when count(r.spice) >= 3 or public.is_admin() then round(avg(r.spice), 1) end
  from public.events e
  left join public.event_ratings r on r.event_id = e.id
  where e.id = event and public.is_member() and (e.audience is distinct from 'admins' or public.is_admin())
  group by e.id;
$$;

-- What people wrote about an event, for admins, in no particular order.
create function public.event_comments(event uuid)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select r.comment from public.event_ratings r
  where r.event_id = event and r.comment <> '' and public.is_admin()
  order by md5(r.comment);
$$;

-- How someone does as a lead or sweep, for admins and themselves. Their own
-- shows once 3 people have rated them; until then "ready" is false.
create function public.lead_rating(member uuid)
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
        select k.kind, count(*) as votes from public.lead_ratings x, unnest(x.praise) as k (kind)
        where x.rated_id = member group by k.kind) p),
      'comments', coalesce(jsonb_agg(r.comment order by md5(r.comment)) filter (where r.comment <> ''), '[]')
    )
  end
  from public.lead_ratings r
  where r.rated_id = member and public.is_member() and (member = auth.uid() or public.is_admin());
$$;

-- Titles that leads and sweeps have earned, which everyone may see: an average
-- of 4.5 stars or more, and 3 different people praising the same thing.
create function public.lead_titles(members uuid[])
returns table (member_id uuid, praise text, votes integer)
language sql
stable
security definer
set search_path = ''
as $$
  select r.rated_id, k.kind, count(distinct r.member_id)::integer
  from public.lead_ratings r, unnest(r.praise) as k (kind)
  where public.is_member() and r.rated_id = any (members)
    and (select avg(a.stars) from public.lead_ratings a where a.rated_id = r.rated_id) >= 4.5
  group by r.rated_id, k.kind
  having count(distinct r.member_id) >= 3
  order by 1, 3 desc, 2;
$$;

revoke execute on function public.event_end(timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function
  public.save_feedback(uuid, boolean, integer, integer, text, jsonb), public.event_rating(uuid),
  public.event_comments(uuid), public.lead_rating(uuid), public.lead_titles(uuid[]) from public, anon;
grant execute on function
  public.save_feedback(uuid, boolean, integer, integer, text, jsonb), public.event_rating(uuid),
  public.event_comments(uuid), public.lead_rating(uuid), public.lead_titles(uuid[]) to authenticated;
