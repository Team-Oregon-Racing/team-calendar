-- Who took part in what, for the participation reports. Admins only.
--
-- Someone took part if they said so afterwards, or an admin added them. Until
-- they've answered, their reply counts: going or registered, or leading or
-- sweeping. "Maybe" and "considering" don't. If they said they couldn't make it, that wins.
--
-- Left out: canceled events, ones that aren't over, and Admins only ones. A team
-- camp counts once, with everything on its schedule. Team Oregon events are listed
-- even if nobody went; other clubs' only if someone did, or OBRA's would swamp it.
create function public.participation(from_day date, to_day date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'Only admins can do this.' using errcode = '42501';
  end if;
  return (
    with over as (
      select e.*, (e.starts_at at time zone 'America/Los_Angeles')::date as day
      from public.events e
      where e.canceled_at is null
        and public.event_end(e.starts_at, e.ends_at) < now()
        and e.audience is distinct from 'admins'
    ),
    -- What the report lists. A camp stands for everything on its schedule.
    listed as (
      select * from over where camp_id is null and day between from_day and to_day
    ),
    parts as (
      select o.id, l.id as listed_id from over o join listed l on l.id = coalesce(o.camp_id, o.id)
    ),
    anyone as (
      select p.id, p.listed_id, r.member_id from parts p join public.rsvps r on r.event_id = p.id
      union select p.id, p.listed_id, a.member_id from parts p join public.attendance a on a.event_id = p.id
      union select p.id, p.listed_id, g.lead_id from parts p join public.pace_groups g on g.event_id = p.id where g.lead_id is not null
      union select p.id, p.listed_id, g.sweep_id from parts p join public.pace_groups g on g.event_id = p.id where g.sweep_id is not null
    ),
    roles as (
      select x.*, a.attended, r.response, r.racing, r.volunteering, r.spectating,
        exists (select 1 from public.pace_groups g where g.event_id = x.id and g.lead_id = x.member_id) as led,
        exists (select 1 from public.pace_groups g where g.event_id = x.id and g.sweep_id = x.member_id) as swept,
        (select count(*) from public.race_results s where s.event_id = x.id and s.member_id = x.member_id) as results,
        (select count(*) from public.race_results s where s.event_id = x.id and s.member_id = x.member_id and s.place <= 3) as podiums
      from anyone x
      left join public.attendance a on a.event_id = x.id and a.member_id = x.member_id
      left join public.rsvps r on r.event_id = x.id and r.member_id = x.member_id
    ),
    came as (
      select listed_id, member_id,
        bool_or(coalesce(attended, false)) as confirmed,
        bool_or(coalesce(racing, false) or results > 0) as racing,
        bool_or(coalesce(volunteering, false)) as volunteering,
        bool_or(coalesce(spectating, false)) as spectating,
        count(*) filter (where led) as led,
        count(*) filter (where swept) as swept,
        sum(podiums) as podiums
      from roles
      where coalesce(attended,
        response in ('going', 'registered') or ((led or swept) and response is distinct from 'not_going'))
      group by listed_id, member_id
    ),
    -- Everyone who was a member at some point in these dates, or took part.
    team as (
      select m.id, m.full_name, m.wtfnb from public.members m
      where ((m.created_at at time zone 'America/Los_Angeles')::date <= to_day
          and (m.removed_at is null or (m.removed_at at time zone 'America/Los_Angeles')::date >= from_day))
        or exists (select 1 from came c where c.member_id = m.id)
    )
    select jsonb_build_object(
      'events', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', l.id, 'title', l.title, 'day', l.day, 'type', l.type, 'wtfnbOnly', l.wtfnb_only,
          'discipline', d.name, 'organizer', o.name, 'team', coalesce(o.is_team, false),
          'people', coalesce((
            select jsonb_agg(jsonb_build_object(
              'id', c.member_id, 'confirmed', c.confirmed, 'racing', c.racing, 'volunteering', c.volunteering,
              'spectating', c.spectating, 'led', c.led, 'swept', c.swept, 'podiums', c.podiums))
            from came c where c.listed_id = l.id), '[]')
        ) order by l.starts_at, l.title)
        from listed l
        left join public.disciplines d on d.id = l.discipline_id
        left join public.organizers o on o.id = l.organizer_id
        where coalesce(o.is_team, false) or exists (select 1 from came c where c.listed_id = l.id)
      ), '[]'),
      'members', coalesce((
        select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.full_name, 'wtfnb', m.wtfnb) order by m.full_name)
        from team m
        where exists (select 1 from came c where c.member_id = m.id)
      ), '[]'),
      'teamSize', (select count(*) from team),
      'wtfnbSize', (select count(*) from team where wtfnb)
    )
  );
end;
$$;

revoke execute on function public.participation(date, date) from public, anon;
grant execute on function public.participation(date, date) to authenticated;
