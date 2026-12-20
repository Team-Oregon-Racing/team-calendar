-- Members, invites, organizers and the role checks every other table uses.
--
-- Access rules, in plain words:
-- * Only invited emails can get an account. Signing in creates the member row
--   from the matching invite; any other new account is refused.
-- * Signed-in members can see each other's names, never each other's emails.
-- * Members can change their own name, units and WTFNB+ setting.
--   Only admins can change roles, remove members or manage invites.
-- * Each member's private calendar-feed token is readable only by them.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.members (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role text not null default 'member' check (role in ('admin', 'member')),
  units text not null default 'mph' check (units in ('mph', 'km')),
  wtfnb boolean not null default false,
  removed_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index members_email_key on public.members (lower(email));

comment on table public.members is
  'Club members. Rows are kept when a member is removed (removed_at is set) so past reports do not change.';
comment on column public.members.wtfnb is
  'Member identifies as WTFNB+. Not secret; lets them RSVP to WTFNB+ only events.';

create table public.member_secrets (
  member_id uuid primary key references public.members (id) on delete cascade,
  ical_token text not null unique
    default encode(extensions.gen_random_bytes(24), 'hex')
);

comment on table public.member_secrets is
  'Private per-member values, readable only by that member.';

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  full_name text not null default '',
  role text not null default 'member' check (role in ('admin', 'member')),
  invited_by uuid references public.members (id) on delete set null,
  invited_at timestamptz not null default now(),
  accepted_at timestamptz
);

create unique index invites_email_key on public.invites (lower(email));

comment on table public.invites is
  'The allowlist: only these emails can get an account. Managed by admins.';

create table public.organizers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  website_domain text,
  created_at timestamptz not null default now()
);

create unique index organizers_name_key on public.organizers (lower(name));

-- ---------------------------------------------------------------------------
-- Role checks, used by the access rules on every table
-- ---------------------------------------------------------------------------

create function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.members
    where id = (select auth.uid()) and removed_at is null
  );
$$;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.members
    where id = (select auth.uid()) and removed_at is null and role = 'admin'
  );
$$;

revoke execute on function public.is_member() from public, anon;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_member() to authenticated;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- New accounts: only invited emails
-- ---------------------------------------------------------------------------

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.invites;
begin
  select * into inv from public.invites
  where lower(email) = lower(new.email);

  if inv.id is null then
    raise exception 'This email has not been invited to the Team Oregon calendar.';
  end if;

  insert into public.members (id, email, full_name, role)
  values (new.id, new.email, inv.full_name, inv.role);

  insert into public.member_secrets (member_id) values (new.id);

  update public.invites set accepted_at = now() where id = inv.id;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Members may not change their own role, email or removal status
-- ---------------------------------------------------------------------------

create function public.protect_member_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.role()) = 'authenticated' and not public.is_admin() then
    if new.role is distinct from old.role
       or new.removed_at is distinct from old.removed_at
       or new.email is distinct from old.email
       or new.id is distinct from old.id then
      raise exception 'Only admins can change roles, emails or membership.';
    end if;
  end if;
  return new;
end;
$$;

create trigger protect_member_fields
  before update on public.members
  for each row execute function public.protect_member_fields();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.members enable row level security;
alter table public.member_secrets enable row level security;
alter table public.invites enable row level security;
alter table public.organizers enable row level security;

-- Signed-out visitors get nothing.
revoke all on public.members, public.member_secrets, public.invites, public.organizers from anon;

-- members: everyone signed in sees names; emails are hidden by column rights
revoke all on public.members from authenticated;
grant select (id, full_name, role, units, wtfnb, removed_at, created_at)
  on public.members to authenticated;
grant update (full_name, units, wtfnb, role, removed_at)
  on public.members to authenticated;

create policy "Members can see the member list"
  on public.members for select to authenticated
  using (public.is_member());

create policy "Members can update themselves"
  on public.members for update to authenticated
  using (id = (select auth.uid()) and public.is_member())
  with check (id = (select auth.uid()));

create policy "Admins can update any member"
  on public.members for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Admins need emails to manage members; this returns them only for admins.
create function public.admin_member_emails()
returns table (id uuid, email text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.email from public.members m where public.is_admin();
$$;

revoke execute on function public.admin_member_emails() from public, anon;
grant execute on function public.admin_member_emails() to authenticated;

-- member_secrets: only your own
revoke all on public.member_secrets from authenticated;
grant select on public.member_secrets to authenticated;

create policy "Members can see their own secrets"
  on public.member_secrets for select to authenticated
  using (member_id = (select auth.uid()) and public.is_member());

-- Resetting the calendar-feed token makes the old feed address stop working.
create function public.reset_ical_token()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if not public.is_member() then
    raise exception 'Not signed in as a member.';
  end if;
  update public.member_secrets set ical_token = new_token
  where member_id = (select auth.uid());
  return new_token;
end;
$$;

revoke execute on function public.reset_ical_token() from public, anon;
grant execute on function public.reset_ical_token() to authenticated;

-- invites: admins only
create policy "Admins can see invites"
  on public.invites for select to authenticated
  using (public.is_admin());

create policy "Admins can add invites"
  on public.invites for insert to authenticated
  with check (public.is_admin());

create policy "Admins can change invites"
  on public.invites for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins can delete invites"
  on public.invites for delete to authenticated
  using (public.is_admin());

-- organizers: members read, admins manage
create policy "Members can see organizers"
  on public.organizers for select to authenticated
  using (public.is_member());

create policy "Admins can add organizers"
  on public.organizers for insert to authenticated
  with check (public.is_admin());

create policy "Admins can change organizers"
  on public.organizers for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins can delete organizers"
  on public.organizers for delete to authenticated
  using (public.is_admin());

-- Starting organizer list. Website domains are filled in later by admins
-- (they help match OBRA listings to organizers).
insert into public.organizers (name) values
  ('Team Oregon'),
  ('Cyclepath'),
  ('River City Bicycles'),
  ('Mudslinger'),
  ('Breakaway Promotions'),
  ('Unknown');
