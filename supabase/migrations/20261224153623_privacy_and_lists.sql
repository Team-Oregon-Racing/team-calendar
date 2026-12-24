-- WTFNB+ becomes private, events say when they've moved, cards can say "New"
-- until they're opened, and members see when a suggestion is answered.

-- ---------------------------------------------------------------------------
-- WTFNB+: only the member and admins, unless the member shows it on their profile
-- ---------------------------------------------------------------------------

alter table public.members
  add column wtfnb_shown boolean not null default false,
  add constraint members_wtfnb_shown_needs_wtfnb check (wtfnb or not wtfnb_shown);
comment on column public.members.wtfnb is 'Private. Read it through wtfnb_members().';
comment on column public.members.wtfnb_shown is 'The member chose to show WTFNB+ on their profile.';
grant select (wtfnb_shown), update (wtfnb_shown) on public.members to authenticated;
revoke select (wtfnb) on public.members from authenticated;

-- Who identifies as WTFNB+, as far as the person asking may know: admins get
-- everyone, other members only themselves.
create function public.wtfnb_members()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.id from public.members m
  where m.wtfnb and public.is_member() and (m.id = auth.uid() or public.is_admin());
$$;

-- ---------------------------------------------------------------------------
-- Moved events remember when they were
-- ---------------------------------------------------------------------------

alter table public.events add column moved_from timestamptz;
comment on column public.events.moved_from is 'When it was to start before it moved. date_changed_at says when it moved.';

create function public.note_moved_event()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  tz constant text := 'America/Los_Angeles';
begin
  -- Still being set up, or already over: nobody needs telling.
  if old.created_at > now() - interval '1 hour' or old.starts_at < now() then
    return new;
  end if;
  -- Only filling in times that were still to be decided isn't a move.
  if (new.starts_at at time zone tz)::date = (old.starts_at at time zone tz)::date
     and (old.times_tbd or new.times_tbd) then
    return new;
  end if;
  -- Moved twice within two weeks: keep the time people first saw.
  new.moved_from := case
    when old.moved_from is not null and old.date_changed_at > now() - interval '14 days' then old.moved_from
    else old.starts_at end;
  new.date_changed_at := now();
  if new.moved_from = new.starts_at then
    -- Back to where it was.
    new.moved_from := null;
    new.date_changed_at := null;
  end if;
  return new;
end;
$$;
create trigger events_note_moved
  before update of starts_at on public.events
  for each row when (old.starts_at is distinct from new.starts_at)
  execute function public.note_moved_event();

-- ---------------------------------------------------------------------------
-- "New" on an event's card until the member opens it, for two weeks at most
-- ---------------------------------------------------------------------------

create table public.event_opens (
  member_id uuid not null default auth.uid() references public.members (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  opened_at timestamptz not null default now(),
  primary key (member_id, event_id)
);
create index event_opens_event_idx on public.event_opens (event_id);
alter table public.event_opens enable row level security;
create policy "Members can see what they opened" on public.event_opens
  for select to authenticated using ((select public.is_member()) and member_id = (select auth.uid()));
create policy "Members can note what they opened" on public.event_opens
  for insert to authenticated with check ((select public.is_member()) and member_id = (select auth.uid()));
revoke all on public.event_opens from anon, authenticated;
grant select, insert on public.event_opens to authenticated;

-- What was there before a member's first visit isn't new to them.
alter table public.event_visits add column first_at timestamptz not null default now();

create function public.mark_event_opened(event uuid)
returns void
language sql
set search_path = ''
as $$
  -- Only events the member can see.
  insert into public.event_opens (member_id, event_id)
  select auth.uid(), e.id from public.events e where e.id = event
  on conflict do nothing;
$$;

-- Runs with the member's own permissions, so it never names an event they can't see.
create function public.new_events()
returns setof uuid
language sql
stable
set search_path = ''
as $$
  select e.id
  from public.event_visits v
  join public.events e on e.created_at > greatest(v.first_at, now() - interval '14 days')
  where v.member_id = auth.uid()
    and e.canceled_at is null
    and e.created_by is distinct from v.member_id
    and not exists (select 1 from public.event_opens o where o.member_id = v.member_id and o.event_id = e.id);
$$;

-- ---------------------------------------------------------------------------
-- Whether a member has seen the answer to their suggestion
-- ---------------------------------------------------------------------------

alter table public.event_suggestions add column answer_seen_at timestamptz;
update public.event_suggestions set answer_seen_at = decided_at where decided_at is not null;

-- Members can't change a suggestion once it's answered, so this does just the one thing.
create function public.mark_suggestions_seen()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.event_suggestions set answer_seen_at = now()
  where member_id = auth.uid() and decided_at is not null and answer_seen_at is null and public.is_member();
$$;

revoke execute on function public.wtfnb_members(), public.note_moved_event(), public.mark_event_opened(uuid),
  public.new_events(), public.mark_suggestions_seen() from public, anon;
grant execute on function public.wtfnb_members(), public.mark_event_opened(uuid), public.new_events(),
  public.mark_suggestions_seen() to authenticated;
