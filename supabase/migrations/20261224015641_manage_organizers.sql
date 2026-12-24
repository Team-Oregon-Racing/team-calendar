-- Admins manage the list of organizers. One that has events can't be deleted,
-- since those events would lose their organizer, and neither can Team Oregon,
-- whose rides are the ones with leads and sweeps.

alter table public.events
  drop constraint events_organizer_id_fkey,
  add constraint events_organizer_id_fkey foreign key (organizer_id) references public.organizers (id) on delete restrict;

create unique index organizers_one_team on public.organizers (is_team) where is_team;

create function public.protect_team_organizer()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.is_team then raise exception 'Team Oregon can''t be deleted: its rides have leads and sweeps.'; end if;
    return old;
  end if;
  if new.is_team is distinct from old.is_team then
    raise exception 'Which organizer is the team can''t be changed.';
  end if;
  return new;
end;
$$;
revoke execute on function public.protect_team_organizer() from public, anon, authenticated;
create trigger organizers_protect_team
  before update or delete on public.organizers
  for each row execute function public.protect_team_organizer();

-- New names
update public.organizers set name = 'Mudslinger Events'
where name = 'Mudslinger' and not exists (select 1 from public.organizers where lower(name) = 'mudslinger events');
update public.pace_groups set name = 'Entire ride' where whole_ride;
