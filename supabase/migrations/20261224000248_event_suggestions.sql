-- Members can suggest events, and link their Slack profile.
--
-- Rules, in plain words:
-- * A suggestion is kept apart from real events, so nothing shows on the
--   calendar until an admin approves it.
-- * Members see, change and withdraw only their own suggestions, and only
--   while they are waiting. Admins see them all.
-- * Only admins approve or decline. Approving adds the event and marks the
--   suggestion in one go, and only works once.

create table public.event_suggestions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null default auth.uid() references public.members (id) on delete cascade,
  -- The filled-in event form, checked again when an admin approves it.
  form jsonb not null,
  note text not null default '',
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'declined')),
  -- What the admin wrote back when declining.
  reply text not null default '',
  event_id uuid references public.events (id) on delete set null,
  decided_by uuid references public.members (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  constraint event_suggestions_form_check
    check (jsonb_typeof(form) = 'object' and length(trim(coalesce(form->>'title', ''))) > 0 and length(form::text) <= 50000),
  constraint event_suggestions_note_check check (length(note) <= 2000 and length(reply) <= 2000),
  constraint event_suggestions_waiting_check check (
    case when status = 'waiting'
      then reply = '' and event_id is null and decided_by is null and decided_at is null
      else decided_at is not null
    end
  )
);
create index event_suggestions_member_idx on public.event_suggestions (member_id);
create index event_suggestions_waiting_idx on public.event_suggestions (created_at) where status = 'waiting';

alter table public.event_suggestions enable row level security;
revoke all on public.event_suggestions from anon, authenticated;
grant select, delete on public.event_suggestions to authenticated;
grant insert (form, note) on public.event_suggestions to authenticated;
grant update (form, note, status, reply, event_id, decided_by, decided_at) on public.event_suggestions to authenticated;

create policy "Members can see their own suggestions, admins all"
  on public.event_suggestions for select to authenticated
  using ((select public.is_member()) and (member_id = (select auth.uid()) or (select public.is_admin())));

create policy "Members can suggest events"
  on public.event_suggestions for insert to authenticated
  with check ((select public.is_member()) and member_id = (select auth.uid()) and status = 'waiting');

create policy "Members can change their own waiting suggestions"
  on public.event_suggestions for update to authenticated
  using ((select public.is_member()) and member_id = (select auth.uid()) and status = 'waiting')
  with check (member_id = (select auth.uid()) and status = 'waiting');

create policy "Admins can decide on suggestions"
  on public.event_suggestions for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Members can withdraw their own waiting suggestions"
  on public.event_suggestions for delete to authenticated
  using ((select public.is_member()) and member_id = (select auth.uid()) and status = 'waiting');

-- Adds the event (or every date of a recurring one) and marks the suggestion.
create function public.admin_approve_suggestion(suggestion uuid, forms jsonb, series jsonb default null)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved uuid;
begin
  if not public.is_admin() then
    raise exception 'Only admins can approve suggestions.';
  end if;
  perform 1 from public.event_suggestions where id = suggestion and status = 'waiting' for update;
  if not found then
    raise exception 'This suggestion was already decided or withdrawn.';
  end if;
  saved := public.admin_save_events(forms, series);
  update public.event_suggestions
    set status = 'approved', event_id = saved, decided_by = (select auth.uid()), decided_at = now()
    where id = suggestion;
  return saved;
end;
$$;

create function public.admin_decline_suggestion(suggestion uuid, message text default '')
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can decline suggestions.';
  end if;
  update public.event_suggestions
    set status = 'declined', reply = trim(coalesce(message, '')), decided_by = (select auth.uid()), decided_at = now()
    where id = suggestion and status = 'waiting';
  if not found then
    raise exception 'This suggestion was already decided or withdrawn.';
  end if;
end;
$$;

revoke execute on function public.admin_approve_suggestion(uuid, jsonb, jsonb) from public, anon;
revoke execute on function public.admin_decline_suggestion(uuid, text) from public, anon;
grant execute on function public.admin_approve_suggestion(uuid, jsonb, jsonb) to authenticated;
grant execute on function public.admin_decline_suggestion(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Slack profile links
-- ---------------------------------------------------------------------------

alter table public.members
  add column slack_url text,
  add constraint members_slack_url_check
    check (slack_url ~ '^https://([a-z0-9-]+\.)+slack\.com/[^[:space:]]+$' and length(slack_url) <= 300);

comment on column public.members.slack_url is
  'Link to the member''s Slack profile, which they paste in themselves. Other members can see it.';

grant select (slack_url), update (slack_url) on public.members to authenticated;
