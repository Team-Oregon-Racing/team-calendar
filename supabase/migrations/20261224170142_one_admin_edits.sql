-- One admin edits an event at a time, so they don't undo each other's changes.
--
-- Opening an event to edit it takes its edit lock. The app keeps the lock while
-- the admin is active, and gives it back when they leave. A forgotten open tab
-- lets go by itself after 5 minutes.

create table public.event_edits (
  event_id uuid primary key references public.events (id) on delete cascade,
  admin_id uuid not null references public.members (id) on delete cascade,
  last_active timestamptz not null default now()
);
alter table public.event_edits enable row level security;
-- Only through the functions below.
revoke all on public.event_edits from anon, authenticated;

-- The name of another admin who is editing this event now, or null. Admins only.
create function public.event_editor(event uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(m.full_name, ''), 'Another admin')
  from public.event_edits x
  join public.members m on m.id = x.admin_id
  where x.event_id = event and x.admin_id <> auth.uid() and x.last_active > now() - interval '5 minutes'
    and public.is_admin();
$$;

-- Takes or keeps the lock. Returns null when this admin has it, or else who does.
create function public.start_editing(event uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'Only admins can change events.' using errcode = '42501';
  end if;
  insert into public.event_edits as x (event_id, admin_id)
  select e.id, auth.uid() from public.events e where e.id = event
  on conflict (event_id) do update set admin_id = excluded.admin_id, last_active = now()
    where x.admin_id = excluded.admin_id or x.last_active <= now() - interval '5 minutes';
  return public.event_editor(event);
end;
$$;

create function public.stop_editing(event uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.event_edits where event_id = event and admin_id = auth.uid();
$$;

revoke execute on function public.event_editor(uuid), public.start_editing(uuid), public.stop_editing(uuid) from public, anon;
grant execute on function public.event_editor(uuid), public.start_editing(uuid), public.stop_editing(uuid) to authenticated;

-- Refuses a change while another admin is editing, however it's sent: saving,
-- canceling, deleting, or choosing a lead. Members' own replies aren't held back.
create function public.one_admin_edits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  editor text;
begin
  if pg_trigger_depth() = 1 and public.changed_by_person() then
    editor := public.event_editor(case when tg_table_name = 'events' then (to_jsonb(old)->>'id')::uuid
      else (to_jsonb(coalesce(new, old))->>'event_id')::uuid end);
    if editor is not null then
      raise exception '% is editing "%" right now, so nothing was saved. Try again when they''re done.', editor,
        (select e.title from public.events e where e.id = case when tg_table_name = 'events' then (to_jsonb(old)->>'id')::uuid
          else (to_jsonb(coalesce(new, old))->>'event_id')::uuid end);
    end if;
  end if;
  return coalesce(new, old);
end;
$$;
revoke execute on function public.one_admin_edits() from public, anon, authenticated;

create trigger events_one_admin_edits before update or delete on public.events
  for each row execute function public.one_admin_edits();
create trigger pace_groups_one_admin_edits before insert or update or delete on public.pace_groups
  for each row execute function public.one_admin_edits();
