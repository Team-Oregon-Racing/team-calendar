-- Leads and sweeps are only for rides Team Oregon organizes: other clubs pick
-- their own. On any other ride, a lead or sweep is left out when it's saved,
-- and changing a ride's organizer to someone else takes its leads and sweeps
-- off. Everyone's replies stay as they are.

alter table public.organizers add column is_team boolean not null default false;
comment on column public.organizers.is_team is 'Team Oregon itself, however its name is written.';
update public.organizers set is_team = true where name = 'Team Oregon';

create function public.organized_by_team(event uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select o.is_team from public.events e join public.organizers o on o.id = e.organizer_id where e.id = event), false);
$$;
revoke execute on function public.organized_by_team(uuid) from public, anon, authenticated;

create function public.leave_out_leads()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.organized_by_team(new.event_id) then
    new.lead_id := null;
    new.sweep_id := null;
    new.lead_out_id := null;
    new.sweep_out_id := null;
  end if;
  return new;
end;
$$;
revoke execute on function public.leave_out_leads() from public, anon, authenticated;
-- Triggers run in order of name: this one comes before the other checks.
create trigger pace_groups_by_team_only
  before insert or update on public.pace_groups
  for each row execute function public.leave_out_leads();

create function public.organizer_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.organized_by_team(new.id) then
    update public.pace_groups set lead_id = null, sweep_id = null, lead_out_id = null, sweep_out_id = null
      where event_id = new.id and num_nonnulls(lead_id, sweep_id, lead_out_id, sweep_out_id) > 0;
  end if;
  return null;
end;
$$;
revoke execute on function public.organizer_changed() from public, anon, authenticated;
create trigger events_organizer_changed
  after update of organizer_id on public.events
  for each row when (new.organizer_id is distinct from old.organizer_id)
  execute function public.organizer_changed();

-- Rides already on the calendar.
update public.pace_groups set lead_id = null, sweep_id = null, lead_out_id = null, sweep_out_id = null
where not public.organized_by_team(event_id) and num_nonnulls(lead_id, sweep_id, lead_out_id, sweep_out_id) > 0;
