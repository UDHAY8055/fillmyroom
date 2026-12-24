-- Applied 2026-12-06
alter table public.reviews alter column booking_id drop not null;
alter table public.reviews add column if not exists reservation_id uuid references public.reservations(id) on delete cascade;
create unique index if not exists reviews_reservation_id_key on public.reviews(reservation_id);
alter table public.reviews drop constraint if exists reviews_one_source;
alter table public.reviews add constraint reviews_one_source check (num_nonnulls(booking_id, reservation_id) = 1);

-- Guests review a planned stay once it has started (confirmed stays only, one review each)
create or replace function public.add_stay_review(p_reservation uuid, p_rating integer, p_comment text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
begin
  select status, guest_name, check_in, property_id into r from reservations where id = p_reservation;
  if not found then return 'not_found'; end if;
  if r.status <> 'confirmed' then return 'not_confirmed'; end if;
  if r.check_in > (now() at time zone 'Asia/Kolkata')::date then return 'too_early'; end if;
  if p_rating < 1 or p_rating > 5 then return 'bad_rating'; end if;
  insert into reviews (reservation_id, property_id, guest_name, rating, comment)
  values (p_reservation, r.property_id, split_part(r.guest_name, ' ', 1), p_rating, left(coalesce(p_comment, ''), 1000))
  on conflict (reservation_id) do nothing;
  return 'ok';
end;
$$;
revoke execute on function public.add_stay_review(uuid, integer, text) from public;
grant execute on function public.add_stay_review(uuid, integer, text) to anon, authenticated;

drop function if exists public.get_reservation(uuid);
create function public.get_reservation(p_id uuid)
returns table(status text, guest_name text, arrival_time text, check_in date, check_out date, guests integer,
  nightly_price integer, total_price integer, property_id uuid, property_name text, town text, address text,
  owner_phone text, photo text, started boolean, reviewed boolean)
language sql
security definer
set search_path = public
as $$
  select r.status, r.guest_name, r.arrival_time, r.check_in, r.check_out, r.guests, r.nightly_price, r.total_price,
         p.id, p.name, p.town, p.address,
         case when r.status = 'confirmed' then c.phone else null end, p.photos[1],
         r.check_in <= (now() at time zone 'Asia/Kolkata')::date,
         exists (select 1 from reviews v where v.reservation_id = r.id)
  from reservations r join properties p on p.id = r.property_id
  left join property_contacts c on c.property_id = p.id
  where r.id = p_id;
$$;
revoke execute on function public.get_reservation(uuid) from public;
grant execute on function public.get_reservation(uuid) to anon, authenticated;
