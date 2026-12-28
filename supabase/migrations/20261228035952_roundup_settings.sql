-- When the weekly Slack roundup goes out.
--
-- In plain words: admins choose the day and hour (Oregon time), or switch it
-- off. The scheduled job reads this every hour, and notes the day it posted so
-- it never posts twice.

create table public.slack_settings (
  -- There is only ever one row.
  id boolean primary key default true check (id),
  roundup_on boolean not null default true,
  -- 0 is Sunday.
  roundup_day smallint not null default 0 check (roundup_day between 0 and 6),
  roundup_hour smallint not null default 5 check (roundup_hour between 0 and 23),
  roundup_posted_on date
);
insert into public.slack_settings default values;

alter table public.slack_settings enable row level security;
revoke all on public.slack_settings from anon, authenticated;
grant select, update (roundup_on, roundup_day, roundup_hour) on public.slack_settings to authenticated;
grant select, update on public.slack_settings to service_role;
create policy "Admins can see the Slack settings"
  on public.slack_settings for select to authenticated using ((select public.is_admin()));
create policy "Admins can change the Slack settings"
  on public.slack_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- The daily WSBA import runs without a person signed in, and checks these.
grant select on public.wsba_skipped to service_role;
