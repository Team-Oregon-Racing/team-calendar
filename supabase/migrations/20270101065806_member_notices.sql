-- Messages at the top of the app: someone else made you lead or sweep, or your
-- suggestion was answered. Each stays until the member dismisses it.

-- One row for each event and role someone else gave a member. Dismissing deletes it.
create table public.lead_notices (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  role text not null check (role in ('lead', 'sweep')),
  created_at timestamptz not null default now(),
  unique (member_id, event_id, role)
);
create index lead_notices_event_idx on public.lead_notices (event_id);

alter table public.lead_notices enable row level security;
revoke all on public.lead_notices from anon, authenticated;
grant select, delete on public.lead_notices to authenticated;

create policy "Members can see their own messages" on public.lead_notices
  for select to authenticated
  using ((select public.is_member()) and member_id = (select auth.uid()));
create policy "Members can dismiss their own messages" on public.lead_notices
  for delete to authenticated
  using ((select public.is_member()) and member_id = (select auth.uid()));

-- Nobody needs telling about what they did themselves, or what the system set up.
create function public.note_assigned_lead_sweep()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then return null; end if;
  insert into public.lead_notices (member_id, event_id, role)
  select s.who, new.event_id, s.role
  from (values
    ('lead', case when tg_op = 'INSERT' or new.lead_id is distinct from old.lead_id then new.lead_id end),
    ('sweep', case when tg_op = 'INSERT' or new.sweep_id is distinct from old.sweep_id then new.sweep_id end)
  ) as s (role, who)
  where s.who is not null and s.who <> auth.uid()
  on conflict (member_id, event_id, role) do update set created_at = now();
  return null;
end;
$$;
revoke execute on function public.note_assigned_lead_sweep() from public, anon, authenticated;

create trigger pace_groups_note_lead_sweep
  after insert or update of lead_id, sweep_id on public.pace_groups
  for each row execute function public.note_assigned_lead_sweep();

-- The member's messages about leading and sweeping, soonest event first. Only
-- what still holds: they have the spot, and the event is on and not over.
create function public.my_lead_notices()
returns table (id uuid, role text, event_id uuid, series_id uuid, title text, type text, starts_at timestamptz)
language sql
stable
set search_path = ''
as $$
  select n.id, n.role, e.id, e.series_id, e.title, e.type::text, e.starts_at
  from public.lead_notices n
  join public.events e on e.id = n.event_id
  where n.member_id = auth.uid()
    and e.canceled_at is null
    and public.event_end(e.starts_at, e.ends_at) > now()
    and exists (
      select 1 from public.pace_groups g
      where g.event_id = e.id and n.member_id = case n.role when 'lead' then g.lead_id else g.sweep_id end
    )
  order by e.starts_at, n.role;
$$;
revoke execute on function public.my_lead_notices() from public, anon;
grant execute on function public.my_lead_notices() to authenticated;

-- Dismisses the message about some answered suggestions of the member's own.
create function public.dismiss_answers(suggestions uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  update public.event_suggestions set answer_seen_at = now()
  where id = any (suggestions) and member_id = auth.uid()
    and decided_at is not null and answer_seen_at is null and public.is_member();
$$;
revoke execute on function public.dismiss_answers(uuid[]) from public, anon;
grant execute on function public.dismiss_answers(uuid[]) to authenticated;
