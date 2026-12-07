begin;
alter table public.listings add column transmission_speeds smallint check(transmission_speeds between 3 and 10);
grant select(transmission_speeds) on public.listings to anon,authenticated;
commit;
