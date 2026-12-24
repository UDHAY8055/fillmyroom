-- Applied 2026-12-06
alter table public.properties
  add column if not exists lat double precision,
  add column if not exists lng double precision;
alter table public.properties drop constraint if exists properties_latlng_check;
alter table public.properties add constraint properties_latlng_check check (
  (lat is null and lng is null) or (lat between 6 and 38 and lng between 66 and 98)
);
