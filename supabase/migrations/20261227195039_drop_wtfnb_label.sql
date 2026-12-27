-- Members no longer choose to show a WTFNB+ label on their profile. Saying they
-- identify as WTFNB+ only lets them reply to those events, and stays between
-- them and the admins. This also drops the check that needed this column.
alter table public.members drop column wtfnb_shown;
