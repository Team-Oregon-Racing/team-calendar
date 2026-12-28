-- A time that was still to be decided and now is set counts as news, like a
-- time that changed: "New time · was TBD".

alter table public.events add column was_tbd boolean not null default false;
comment on column public.events.was_tbd is 'Its time was still to be decided until date_changed_at.';

create or replace function public.note_moved_event()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  tz constant text := 'America/Los_Angeles';
  lately constant boolean := coalesce(old.date_changed_at > now() - interval '14 days', false);
begin
  -- Still being set up, or already over: nobody needs telling.
  if old.created_at > now() - interval '1 hour' or old.starts_at < now() then
    return new;
  end if;
  if (new.starts_at at time zone tz)::date = (old.starts_at at time zone tz)::date then
    if new.times_tbd then
      -- Back to being decided: there's no new time to point out.
      if old.was_tbd then
        new.was_tbd := false;
        new.date_changed_at := null;
      end if;
      return new;
    end if;
    if old.times_tbd or (old.was_tbd and lately) then
      -- One that also changed days lately keeps saying which day it was.
      if old.times_tbd and lately and old.moved_from is not null then
        return new;
      end if;
      new.was_tbd := true;
      new.moved_from := null;
      new.date_changed_at := now();
      return new;
    end if;
  end if;
  new.was_tbd := false;
  -- Moved twice within two weeks: keep the time people first saw.
  new.moved_from := case when old.moved_from is not null and lately then old.moved_from else old.starts_at end;
  new.date_changed_at := now();
  if new.moved_from = new.starts_at then
    -- Back to where it was.
    new.moved_from := null;
    new.date_changed_at := null;
  end if;
  return new;
end;
$$;
