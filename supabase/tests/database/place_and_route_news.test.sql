-- Events say so when their location or route changes
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(25);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values ('amy@example.com', 'Amy Admin', 'admin');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e9', 'amy@example.com', 'authenticated', 'authenticated');
insert into public.events (id, type, title, starts_at, created_at, location_name, address) values
  ('00000000-0000-0000-0000-00000000ee01', 'off_bike', 'Talk', '2099-05-01 18:00-07', now() - interval '3 days', 'The shop', '1 Main St'),
  ('00000000-0000-0000-0000-00000000ee02', 'off_bike', 'Just added', '2099-05-01 18:00-07', now(), 'The shop', null),
  ('00000000-0000-0000-0000-00000000ee03', 'off_bike', 'Nowhere yet', '2099-05-01 18:00-07', now() - interval '3 days', null, null);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);

create function pg_temp.place(n int) returns text language sql as
$$ select case when place_changed_at is null then 'none' else 'was ' || coalesce(old_place, 'TBD') end
   from public.events where id = ('00000000-0000-0000-0000-00000000ee0' || n)::uuid $$;
create function pg_temp.move(n int, place text, addr text) returns void language sql as
$$ update public.events set location_name = place, address = addr where id = ('00000000-0000-0000-0000-00000000ee0' || n)::uuid $$;

select pg_temp.move(1, 'the shop ', '1 Main St');
select is(pg_temp.place(1), 'none', 'Tidying the name is not a move');
select pg_temp.move(1, 'The shop, back door', '1 Main St');
select is(pg_temp.place(1), 'was the shop ', 'Another name at the same address is');
select pg_temp.move(1, 'The shop', '1 Main St');
select is(pg_temp.place(1), 'none', 'and changing it back clears the note');
select pg_temp.move(1, null, '1 Main St');
select is(pg_temp.place(1), 'none', 'Leaving just the address is not a move');
select pg_temp.move(1, 'The shop', '1 Main St');
select is(pg_temp.place(1), 'none', 'Nor is naming it again');
select pg_temp.move(1, 'The park', '2 Oak St');
select is(pg_temp.place(1), 'was The shop', 'A new place says where it was');
select pg_temp.move(1, 'The cafe', '3 Elm St');
select is(pg_temp.place(1), 'was The shop', 'Moving it again keeps the first');
select pg_temp.move(1, 'The shop', '1 Main St');
select is(pg_temp.place(1), 'none', 'Moving it back clears the note');
select pg_temp.move(1, 'The shop', '9 Far St');
select is(pg_temp.place(1), 'was The shop', 'The same name at another address is a move');
select is((select old_address from public.events where id = '00000000-0000-0000-0000-00000000ee01'), '1 Main St', 'and keeps the old address');
update public.events set location_type = 'virtual', virtual_platform = 'Zwift', location_name = null, address = null where id = '00000000-0000-0000-0000-00000000ee01';
select is(pg_temp.place(1), 'was The shop', 'So is going virtual');
select pg_temp.move(2, 'The park', null);
select is(pg_temp.place(2), 'none', 'Fixing one just added is not');
select pg_temp.move(3, 'The park', null);
select is(pg_temp.place(3), 'was TBD', 'A place that was not known yet counts');
select pg_temp.move(3, 'The park', '2 Oak St');
select is(pg_temp.place(3), 'was TBD', 'Adding its address changes nothing');
select pg_temp.move(3, null, null);
select is(pg_temp.place(3), 'none', 'Without a place there is nothing new to say');

-- Routes
create temp table ride as select public.admin_save_event('{"type":"ride","title":"Ride","start_date":"2099-05-01","ride_area":"Sellwood",
  "options":[{"key":"a","name":"20","distance_km":"32"}],"links":[{"option_key":"a","kind":"other","url":"https://ridewithgps.com/routes/1"}]}') as id;
create function pg_temp.save(url text, area text, extra text default null) returns text language plpgsql as $$
declare ride_id uuid := (select id from ride); opt uuid := (select id from public.event_options where event_id = ride_id);
begin
  perform public.admin_save_event(jsonb_build_object('id', ride_id, 'type', 'ride', 'title', 'Ride', 'start_date', '2099-05-01', 'ride_area', area,
    'options', jsonb_build_array(jsonb_build_object('id', opt, 'key', 'a', 'name', '20', 'distance_km', '32')),
    'links', (select coalesce(jsonb_agg(jsonb_build_object('option_key', 'a', 'kind', 'other', 'url', u)), '[]') from unnest(array[url, extra]) u where u is not null)));
  return (select case when route_changed_at is null then 'none' else 'new' end from public.events where id = ride_id);
end $$;
select is(pg_temp.save('https://ridewithgps.com/routes/2', 'Sellwood'), 'none', 'Changing the route of a ride just added is not news');
reset role;
update public.events set created_at = now() - interval '3 days' where id = (select id from ride);
set local role authenticated;
select is(pg_temp.save('https://ridewithgps.com/routes/2', 'Sellwood'), 'none', 'Saving it as it was is not');
select is(pg_temp.save('https://ridewithgps.com/routes/2?privacy_code=x', 'Sellwood'), 'none', 'Nor is the same route with more in its link');
select is(pg_temp.save('https://ridewithgps.com/routes/2', 'Sellwood', 'https://ridewithgps.com/routes/5'), 'none', 'Nor is one more link');
select is(pg_temp.save('https://ridewithgps.com/routes/2', 'Sellwood'), 'none', 'Nor is taking one away');
select is(pg_temp.save('https://ridewithgps.com/routes/3', 'Sellwood'), 'new', 'Another route is');
select is(pg_temp.save('https://ridewithgps.com/routes/2', 'Sellwood'), 'none', 'Putting the first one back clears it');
select is(pg_temp.save('https://ridewithgps.com/routes/2', 'Gresham'), 'new', 'So is going somewhere else');
select pg_temp.save('https://ridewithgps.com/routes/2', 'Sellwood');
select is(pg_temp.save(null, 'Sellwood'), 'none', 'Taking the only route away is not');
select is(pg_temp.save('https://ridewithgps.com/routes/7', 'Sellwood'), 'none', 'Nor is adding a first one');

select * from finish();
rollback;
