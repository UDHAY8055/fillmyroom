-- Applied 2026-12-05
alter table public.bookings add column if not exists guests int not null default 1;
alter table public.bookings drop constraint if exists bookings_guests_check;
alter table public.bookings add constraint bookings_guests_check check (guests between 1 and 30);

drop function if exists public.get_booking(uuid);
create function public.get_booking(p_id uuid)
returns table (
  status text, guest_name text, arrival_time text, offer_date date, price int,
  property_id uuid, property_name text, town text, address text,
  owner_phone text, reviewed boolean, guests int, photo text
)
language sql security definer set search_path = public
as $$
  select b.status::text, b.guest_name::text, b.arrival_time::text, o.offer_date, o.price::int,
         p.id, p.name::text, p.town::text, p.address::text,
         case when b.status = 'confirmed' then c.phone::text else null end,
         exists (select 1 from reviews r where r.booking_id = b.id),
         b.guests,
         p.photos[1]
  from bookings b
  join tonight_offers o on o.id = b.offer_id
  join properties p on p.id = o.property_id
  left join property_contacts c on c.property_id = p.id
  where b.id = p_id;
$$;
grant execute on function public.get_booking(uuid) to anon, authenticated;
