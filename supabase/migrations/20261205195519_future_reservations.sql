-- Applied 2026-12-05
-- Future-date stays (request to book at the owner's usual price)
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  check_in date not null,
  check_out date not null,
  guests int not null default 1 check (guests between 1 and 30),
  guest_name text not null,
  guest_phone text not null,
  arrival_time text not null default '',
  status text not null default 'pending' check (status in ('pending','confirmed','rejected','cancelled')),
  nightly_price int not null default 0,
  total_price int not null default 0,
  created_at timestamptz not null default now(),
  check (check_out > check_in)
);
create index if not exists reservations_property_dates on public.reservations (property_id, check_in, check_out);
alter table public.reservations enable row level security;

create policy "Anyone can request a stay" on public.reservations for insert to anon, authenticated with check (true);
create policy "Owners see their stay requests" on public.reservations for select to authenticated
  using (exists (select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid()));
create policy "Admins see all stay requests" on public.reservations for select to authenticated using (public.is_admin());

-- Server decides status and price; checks dates
create or replace function public.reservation_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  pr record;
  today date := (now() at time zone 'Asia/Kolkata')::date;
  nights int;
begin
  select normal_price, approved, max_guests into pr from properties where id = new.property_id;
  if not found or not pr.approved then raise exception 'Place not available'; end if;
  nights := new.check_out - new.check_in;
  if new.check_in < today then raise exception 'Check-in date has passed'; end if;
  if nights < 1 or nights > 30 then raise exception 'Stays can be 1 to 30 nights'; end if;
  if new.check_in > today + 365 then raise exception 'Dates too far ahead'; end if;
  if new.guests > pr.max_guests then raise exception 'Too many guests for this place'; end if;
  new.status := 'pending';
  new.nightly_price := pr.normal_price;
  new.total_price := pr.normal_price * nights;
  new.created_at := now();
  return new;
end; $$;
revoke execute on function public.reservation_before_insert() from public, anon, authenticated;
drop trigger if exists reservation_before_insert on public.reservations;
create trigger reservation_before_insert before insert on public.reservations
for each row execute function public.reservation_before_insert();

-- Nights an owner has closed
create table if not exists public.blocked_nights (
  property_id uuid not null references public.properties(id) on delete cascade,
  night date not null,
  primary key (property_id, night)
);
alter table public.blocked_nights enable row level security;
create policy "Anyone can see blocked nights" on public.blocked_nights for select to anon, authenticated using (true);
create policy "Owners manage blocked nights" on public.blocked_nights for all to authenticated
  using (exists (select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid()))
  with check (exists (select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid()));

-- Nights that can't be booked for a place (blocked or already confirmed)
create or replace function public.unavailable_nights(p_property uuid, p_from date, p_to date)
returns setof date language sql stable security definer set search_path = public as $$
  select night from blocked_nights where property_id = p_property and night >= p_from and night < p_to
  union
  select d::date from reservations r,
    generate_series(greatest(r.check_in, p_from), least(r.check_out, p_to) - 1, interval '1 day') d
  where r.property_id = p_property and r.status = 'confirmed' and r.check_in < p_to and r.check_out > p_from;
$$;
grant execute on function public.unavailable_nights(uuid, date, date) to anon, authenticated;

-- Places in a town free for the whole range
create or replace function public.available_places(p_town text, p_in date, p_out date, p_guests int)
returns setof uuid language sql stable security definer set search_path = public as $$
  select p.id from properties p
  where p.approved and p.town = p_town and p.max_guests >= greatest(p_guests, 1)
    and not exists (select 1 from blocked_nights b where b.property_id = p.id and b.night >= p_in and b.night < p_out)
    and not exists (select 1 from reservations r where r.property_id = p.id and r.status = 'confirmed'
                    and r.check_in < p_out and r.check_out > p_in);
$$;
grant execute on function public.available_places(text, date, date, int) to anon, authenticated;

-- Traveller's status page (private link)
create or replace function public.get_reservation(p_id uuid)
returns table (status text, guest_name text, arrival_time text, check_in date, check_out date, guests int,
  nightly_price int, total_price int, property_id uuid, property_name text, town text, address text,
  owner_phone text, photo text)
language sql security definer set search_path = public as $$
  select r.status, r.guest_name, r.arrival_time, r.check_in, r.check_out, r.guests, r.nightly_price, r.total_price,
         p.id, p.name, p.town, p.address,
         case when r.status = 'confirmed' then c.phone else null end, p.photos[1]
  from reservations r join properties p on p.id = r.property_id
  left join property_contacts c on c.property_id = p.id
  where r.id = p_id;
$$;
grant execute on function public.get_reservation(uuid) to anon, authenticated;

create or replace function public.cancel_reservation(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare s text;
begin
  select status into s from reservations where id = p_id for update;
  if not found then return 'not_found'; end if;
  if s not in ('pending','confirmed') then return s; end if;
  update reservations set status = 'cancelled' where id = p_id;
  return 'cancelled';
end; $$;
grant execute on function public.cancel_reservation(uuid) to anon, authenticated;

-- Owner answers; accepting checks the dates are still free
create or replace function public.answer_reservation(p_id uuid, p_accept boolean)
returns text language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select rv.*, p.owner_id into r from reservations rv join properties p on p.id = rv.property_id
  where rv.id = p_id for update of rv;
  if not found or r.owner_id <> auth.uid() then return 'not_allowed'; end if;
  if r.status <> 'pending' then return r.status; end if;
  if not p_accept then
    update reservations set status = 'rejected' where id = p_id;
    return 'rejected';
  end if;
  if exists (select 1 from unavailable_nights(r.property_id, r.check_in, r.check_out)) then
    return 'dates_taken';
  end if;
  update reservations set status = 'confirmed' where id = p_id;
  return 'confirmed';
end; $$;
revoke execute on function public.answer_reservation(uuid, boolean) from public, anon;
grant execute on function public.answer_reservation(uuid, boolean) to authenticated;
