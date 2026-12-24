-- Applied 2026-12-06
create extension if not exists pg_cron;

-- Keeps the prototype's sample listings bookable: tonight deals for the next 10 nights,
-- and clears old unbooked sample deals. Real owners' offers are never touched.
create or replace function public.roll_sample_offers()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  today date := (now() at time zone 'Asia/Kolkata' - interval '6 hours')::date; -- "night of" rule: night runs until 6 AM
  added integer;
begin
  insert into tonight_offers (property_id, offer_date, price, rooms_left, latest_checkin)
  select p.id, d::date, last.price, greatest(last.rooms_left, 1), last.latest_checkin
  from properties p
  cross join generate_series(today, today + 9, interval '1 day') d
  join lateral (
    select o.price, o.rooms_left, o.latest_checkin
    from tonight_offers o
    where o.property_id = p.id
    order by o.offer_date desc
    limit 1
  ) last on true
  where p.approved
    and p.description like '%(Sample listing for the FillMyRoom prototype.)'
    and not exists (select 1 from tonight_offers x where x.property_id = p.id and x.offer_date = d::date);
  get diagnostics added = row_count;

  delete from tonight_offers o
  using properties p
  where p.id = o.property_id
    and p.description like '%(Sample listing for the FillMyRoom prototype.)'
    and o.offer_date < today - 2
    and not exists (select 1 from bookings b where b.offer_id = o.id);

  return added;
end;
$$;
revoke execute on function public.roll_sample_offers() from public, anon, authenticated;

-- Every day at 06:35 India time (01:05 UTC), just after the night rolls over
select cron.schedule('roll-sample-offers', '5 1 * * *', $$select public.roll_sample_offers()$$);
