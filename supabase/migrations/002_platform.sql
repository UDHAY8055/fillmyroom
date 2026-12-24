-- FillMyRoom · Phase 2 database update
-- Run once in Supabase → SQL Editor. Safe to run again (every step checks first).

------------------------------------------------------------
-- 1. Description + amenities for each place
------------------------------------------------------------
alter table properties add column if not exists description text not null default '';
alter table properties add column if not exists amenities text[] not null default '{}';

------------------------------------------------------------
-- 2. Admins (people who approve new places)
------------------------------------------------------------
create table if not exists admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table admins enable row level security;

drop policy if exists "Admins can see admins" on admins;
create policy "Admins can see admins" on admins for select to authenticated
using (user_id = auth.uid());

-- Make the founder an admin (put your own login email here)
insert into admins (user_id)
select id from auth.users where email = 'you@example.com'
on conflict (user_id) do nothing;

create or replace function is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;
grant execute on function is_admin() to anon, authenticated;

drop policy if exists "Admins see all properties" on properties;
create policy "Admins see all properties" on properties for select to authenticated
using (is_admin());

drop policy if exists "Admins update all properties" on properties;
create policy "Admins update all properties" on properties for update to authenticated
using (is_admin()) with check (is_admin());

drop policy if exists "Admins see all contacts" on property_contacts;
create policy "Admins see all contacts" on property_contacts for select to authenticated
using (is_admin());

drop policy if exists "Admins see all bookings" on bookings;
create policy "Admins see all bookings" on bookings for select to authenticated
using (is_admin());

------------------------------------------------------------
-- 3. Bookings can be cancelled
------------------------------------------------------------
alter table bookings drop constraint if exists bookings_status_check;
alter table bookings add constraint bookings_status_check
  check (status in ('pending', 'confirmed', 'rejected', 'cancelled'));

-- Traveller cancels with their private booking link
create or replace function cancel_booking(p_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  b record;
begin
  select * into b from bookings where id = p_id for update;
  if not found then return 'not_found'; end if;
  if b.status not in ('pending', 'confirmed') then return b.status; end if;
  if b.status = 'confirmed' then
    update tonight_offers set rooms_left = rooms_left + 1 where id = b.offer_id;
  end if;
  update bookings set status = 'cancelled' where id = p_id;
  return 'cancelled';
end;
$$;
grant execute on function cancel_booking(uuid) to anon, authenticated;

-- Owner accepts: one safe step (never goes below 0 rooms)
create or replace function accept_booking(p_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  b record;
  left_now int;
begin
  select bk.*, p.owner_id into b
  from bookings bk
  join tonight_offers o on o.id = bk.offer_id
  join properties p on p.id = o.property_id
  where bk.id = p_id
  for update of bk;
  if not found or b.owner_id <> auth.uid() then return 'not_allowed'; end if;
  if b.status <> 'pending' then return b.status; end if;

  update tonight_offers set rooms_left = rooms_left - 1
  where id = b.offer_id and rooms_left > 0
  returning rooms_left into left_now;
  if left_now is null then return 'full'; end if;

  update bookings set status = 'confirmed' where id = p_id;
  return 'confirmed';
end;
$$;
grant execute on function accept_booking(uuid) to authenticated;

------------------------------------------------------------
-- 4. Reviews (only guests with a confirmed stay can review)
------------------------------------------------------------
create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references bookings(id) on delete cascade,
  property_id uuid not null references properties(id) on delete cascade,
  guest_name text not null,
  rating int not null check (rating between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now()
);
alter table reviews enable row level security;

drop policy if exists "Anyone can read reviews" on reviews;
create policy "Anyone can read reviews" on reviews for select to anon, authenticated
using (true);

create or replace view property_ratings
with (security_invoker = true) as
select property_id, round(avg(rating)::numeric, 2) as avg_rating, count(*)::int as review_count
from reviews
group by property_id;
grant select on property_ratings to anon, authenticated;

create or replace function add_review(p_booking uuid, p_rating int, p_comment text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  b record;
begin
  select bk.status, bk.guest_name, o.offer_date, o.property_id into b
  from bookings bk join tonight_offers o on o.id = bk.offer_id
  where bk.id = p_booking;
  if not found then return 'not_found'; end if;
  if b.status <> 'confirmed' then return 'not_confirmed'; end if;
  if p_rating < 1 or p_rating > 5 then return 'bad_rating'; end if;
  insert into reviews (booking_id, property_id, guest_name, rating, comment)
  values (p_booking, b.property_id, split_part(b.guest_name, ' ', 1), p_rating, left(coalesce(p_comment, ''), 1000))
  on conflict (booking_id) do nothing;
  return 'ok';
end;
$$;
grant execute on function add_review(uuid, int, text) to anon, authenticated;

------------------------------------------------------------
-- 5. Booking status page also says whether a review was left
------------------------------------------------------------
drop function if exists get_booking(uuid);
create function get_booking(p_id uuid)
returns table (
  status text,
  guest_name text,
  arrival_time text,
  offer_date date,
  price int,
  property_id uuid,
  property_name text,
  town text,
  address text,
  owner_phone text,
  reviewed boolean
)
language sql
security definer
set search_path = public
as $$
  select
    b.status::text,
    b.guest_name::text,
    b.arrival_time::text,
    o.offer_date,
    o.price::int,
    p.id,
    p.name::text,
    p.town::text,
    p.address::text,
    case when b.status = 'confirmed' then c.phone::text else null end,
    exists (select 1 from reviews r where r.booking_id = b.id)
  from bookings b
  join tonight_offers o on o.id = b.offer_id
  join properties p on p.id = o.property_id
  left join property_contacts c on c.property_id = p.id
  where b.id = p_id;
$$;
grant execute on function get_booking(uuid) to anon, authenticated;

------------------------------------------------------------
-- 6. Safety locks
------------------------------------------------------------
-- Only admins can approve a place (owners can't approve themselves)
create or replace function protect_approved()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_admin() then
    if tg_op = 'INSERT' then
      new.approved := false;
    elsif new.approved is distinct from old.approved then
      new.approved := old.approved;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists protect_approved on properties;
create trigger protect_approved before insert or update on properties
for each row execute function protect_approved();

-- A new booking request always starts as "pending"
create or replace function new_booking_pending()
returns trigger
language plpgsql
as $$
begin
  new.status := 'pending';
  return new;
end;
$$;
drop trigger if exists new_booking_pending on bookings;
create trigger new_booking_pending before insert on bookings
for each row execute function new_booking_pending();
