-- Another place at the same address counts as a new location too, such as another
-- trailhead when the address only names the town.

create or replace function public.note_new_place()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  -- What the event says first: the place's name, else its address, or the platform.
  was text := case when old.location_type = 'virtual' then coalesce(old.virtual_platform, 'Virtual')
    else coalesce(old.location_name, old.address) end;
  now_at text := case when new.location_type = 'virtual' then coalesce(new.virtual_platform, 'Virtual')
    else coalesce(new.location_name, new.address) end;
  was_address text := case when old.location_type = 'in_person' then old.address end;
  now_address text := case when new.location_type = 'in_person' then new.address end;
begin
  -- Still being set up, or already over: nobody needs telling.
  if old.created_at > now() - interval '1 hour' or old.starts_at < now() then
    return new;
  end if;
  if now_at is null then
    -- Back to being decided: there's no new place to point out.
    new.place_changed_at := null;
    new.old_place := null;
    new.old_address := null;
    return new;
  end if;
  -- Not a move: the same place written differently, a name added to an address, or an address to a name.
  -- Another name at the same address is one, as an address can be as wide as a town.
  if (lower(trim(was)) = lower(trim(now_at))
      and coalesce(lower(trim(was_address)) = lower(trim(now_address)), true))
    or (lower(trim(was_address)) = lower(trim(now_address))
      and (old.location_name is null or new.location_name is null)) then
    return new;
  end if;
  -- Moved twice within two weeks: keep the place people first saw.
  if old.place_changed_at is null or old.place_changed_at <= now() - interval '14 days' then
    new.old_place := was;
    new.old_address := was_address;
  end if;
  new.place_changed_at := now();
  if lower(trim(new.old_place)) = lower(trim(now_at))
    and lower(trim(new.old_address)) is not distinct from lower(trim(now_address)) then
    -- Back to where it was.
    new.place_changed_at := null;
    new.old_place := null;
    new.old_address := null;
  end if;
  return new;
end;
$$;
