-- Applied 2026-12-24
drop function if exists public.get_booking(uuid);
create function public.get_booking(p_id uuid)
returns table(status text, guest_name text, arrival_time text, offer_date date, price integer, property_id uuid,
  property_name text, town text, address text, owner_phone text, reviewed boolean, guests integer, photo text,
  pay_total integer, pay_fee integer, pay_status text, pay_mode text, refund_amount integer, refund_note text)
language sql security definer set search_path = public as $$
  select b.status::text, b.guest_name::text, b.arrival_time::text, o.offer_date, o.price::int,
         p.id, p.name::text, p.town::text, p.address::text,
         case when b.status = 'confirmed' then c.phone::text else null end,
         exists (select 1 from reviews r where r.booking_id = b.id),
         b.guests, p.photos[1],
         pm.total, pm.fee, pm.status, pm.mode, pm.refund_amount, pm.refund_note
  from bookings b
  join tonight_offers o on o.id = b.offer_id
  join properties p on p.id = o.property_id
  left join property_contacts c on c.property_id = p.id
  left join payments pm on pm.booking_id = b.id
  where b.id = p_id;
$$;
revoke execute on function public.get_booking(uuid) from public;
grant execute on function public.get_booking(uuid) to anon, authenticated;

drop function if exists public.get_reservation(uuid);
create function public.get_reservation(p_id uuid)
returns table(status text, guest_name text, arrival_time text, check_in date, check_out date, guests integer,
  nightly_price integer, total_price integer, property_id uuid, property_name text, town text, address text,
  owner_phone text, photo text, started boolean, reviewed boolean,
  pay_total integer, pay_fee integer, pay_status text, pay_mode text, refund_amount integer, refund_note text)
language sql security definer set search_path = public as $$
  select r.status, r.guest_name, r.arrival_time, r.check_in, r.check_out, r.guests, r.nightly_price, r.total_price,
         p.id, p.name, p.town, p.address,
         case when r.status = 'confirmed' then c.phone else null end, p.photos[1],
         r.check_in <= (now() at time zone 'Asia/Kolkata')::date,
         exists (select 1 from reviews v where v.reservation_id = r.id),
         pm.total, pm.fee, pm.status, pm.mode, pm.refund_amount, pm.refund_note
  from reservations r join properties p on p.id = r.property_id
  left join property_contacts c on c.property_id = p.id
  left join payments pm on pm.reservation_id = r.id
  where r.id = p_id;
$$;
revoke execute on function public.get_reservation(uuid) from public;
grant execute on function public.get_reservation(uuid) to anon, authenticated;
