-- FillMyRoom database schema (Supabase / Postgres)
-- Snapshot of the live database structure, 25 Dec 2026. Structure only: no data.
-- To rebuild: create a Supabase project, enable the pg_net, pg_cron and pgcrypto extensions, then run this file.
-- Change the functions/v1 URLs below to your own project's URL.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_net;
create extension if not exists pg_cron;

-- ========== Tables ==========
create table public.admins (
  user_id uuid not null,
  constraint admins_pkey PRIMARY KEY (user_id)
);

create table public.assistant_usage (
  day date not null,
  visitor text not null,
  count integer default 0 not null,
  constraint assistant_usage_pkey PRIMARY KEY (day, visitor)
);

create table public.autopilot (
  property_id uuid not null,
  enabled boolean default true not null,
  post_hour integer default 19 not null,
  discount_pct integer default 40 not null,
  rooms integer default 1 not null,
  latest_checkin text default '11:59 PM'::text not null,
  last_posted date,
  updated_at timestamp with time zone default now() not null,
  constraint autopilot_pkey PRIMARY KEY (property_id),
  constraint autopilot_discount_pct_check CHECK (((discount_pct >= 10) AND (discount_pct <= 50))),
  constraint autopilot_post_hour_check CHECK (((post_hour >= 12) AND (post_hour <= 23))),
  constraint autopilot_rooms_check CHECK (((rooms >= 1) AND (rooms <= 50)))
);

create table public.blocked_nights (
  property_id uuid not null,
  night date not null,
  constraint blocked_nights_pkey PRIMARY KEY (property_id, night)
);

create table public.bookings (
  id uuid default gen_random_uuid() not null,
  offer_id uuid not null,
  guest_name text not null,
  guest_phone text not null,
  arrival_time text,
  status text default 'pending'::text not null,
  created_at timestamp with time zone default now(),
  guests integer default 1 not null,
  notified_at timestamp with time zone,
  tg_host_at timestamp with time zone,
  constraint bookings_pkey PRIMARY KEY (id),
  constraint bookings_guests_check CHECK (((guests >= 1) AND (guests <= 30))),
  constraint bookings_status_check CHECK ((status = ANY (ARRAY['awaiting_payment'::text, 'pending'::text, 'confirmed'::text, 'rejected'::text, 'cancelled'::text, 'expired'::text])))
);

create table public.deal_alert_sent (
  alert_id uuid not null,
  offer_id uuid not null,
  sent_at timestamp with time zone default now() not null,
  constraint deal_alert_sent_pkey PRIMARY KEY (alert_id, offer_id)
);

create table public.deal_alerts (
  id uuid default gen_random_uuid() not null,
  chat_id bigint not null,
  town text not null,
  max_price integer not null,
  created_at timestamp with time zone default now() not null,
  constraint deal_alerts_chat_id_town_key UNIQUE (chat_id, town),
  constraint deal_alerts_pkey PRIMARY KEY (id),
  constraint deal_alerts_max_price_check CHECK (((max_price >= 100) AND (max_price <= 100000)))
);

create table public.payments (
  id uuid default gen_random_uuid() not null,
  booking_id uuid,
  reservation_id uuid,
  room_amount integer not null,
  fee integer not null,
  total integer not null,
  mode text default 'razorpay'::text not null,
  order_id text,
  payment_id text,
  status text default 'created'::text not null,
  refund_amount integer,
  refund_id text,
  refund_note text,
  created_at timestamp with time zone default now() not null,
  paid_at timestamp with time zone,
  refunded_at timestamp with time zone,
  constraint payments_booking_id_key UNIQUE (booking_id),
  constraint payments_order_id_key UNIQUE (order_id),
  constraint payments_reservation_id_key UNIQUE (reservation_id),
  constraint payments_pkey PRIMARY KEY (id),
  constraint payments_fee_check CHECK ((fee >= 0)),
  constraint payments_mode_check CHECK ((mode = ANY (ARRAY['razorpay'::text, 'demo'::text]))),
  constraint payments_one_target CHECK ((num_nonnulls(booking_id, reservation_id) = 1)),
  constraint payments_room_amount_check CHECK ((room_amount >= 0)),
  constraint payments_status_check CHECK ((status = ANY (ARRAY['created'::text, 'paid'::text, 'refund_pending'::text, 'refunded'::text, 'refund_failed'::text]))),
  constraint payments_total_check CHECK ((total >= 0))
);

create table public.properties (
  id uuid default gen_random_uuid() not null,
  owner_id uuid not null,
  name text not null,
  property_type text default 'room'::text not null,
  town text not null,
  address text,
  normal_price integer not null,
  max_guests integer default 2 not null,
  photo_url text,
  approved boolean default false,
  created_at timestamp with time zone default now(),
  photos text[] default '{}'::text[] not null,
  description text default ''::text not null,
  amenities text[] default '{}'::text[] not null,
  lat double precision,
  lng double precision,
  constraint properties_pkey PRIMARY KEY (id),
  constraint properties_latlng_check CHECK ((((lat IS NULL) AND (lng IS NULL)) OR (((lat >= (6)::double precision) AND (lat <= (38)::double precision)) AND ((lng >= (66)::double precision) AND (lng <= (98)::double precision))))),
  constraint properties_property_type_check CHECK ((property_type = ANY (ARRAY['room'::text, 'homestay'::text, 'farmhouse'::text, 'villa'::text])))
);

create table public.property_contacts (
  property_id uuid not null,
  phone text not null,
  constraint property_contacts_pkey PRIMARY KEY (property_id)
);

create table public.reservations (
  id uuid default gen_random_uuid() not null,
  property_id uuid not null,
  check_in date not null,
  check_out date not null,
  guests integer default 1 not null,
  guest_name text not null,
  guest_phone text not null,
  arrival_time text default ''::text not null,
  status text default 'pending'::text not null,
  nightly_price integer default 0 not null,
  total_price integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  notified_at timestamp with time zone,
  tg_host_at timestamp with time zone,
  constraint reservations_pkey PRIMARY KEY (id),
  constraint reservations_check CHECK ((check_out > check_in)),
  constraint reservations_guests_check CHECK (((guests >= 1) AND (guests <= 30))),
  constraint reservations_status_check CHECK ((status = ANY (ARRAY['awaiting_payment'::text, 'pending'::text, 'confirmed'::text, 'rejected'::text, 'cancelled'::text, 'expired'::text])))
);

create table public.review_summaries (
  property_id uuid not null,
  summary text not null,
  review_count integer not null,
  updated_at timestamp with time zone default now() not null,
  constraint review_summaries_pkey PRIMARY KEY (property_id)
);

create table public.reviews (
  id uuid default gen_random_uuid() not null,
  booking_id uuid,
  property_id uuid not null,
  guest_name text not null,
  rating integer not null,
  comment text default ''::text not null,
  created_at timestamp with time zone default now() not null,
  reservation_id uuid,
  constraint reviews_booking_id_key UNIQUE (booking_id),
  constraint reviews_pkey PRIMARY KEY (id),
  constraint reviews_one_source CHECK ((num_nonnulls(booking_id, reservation_id) = 1)),
  constraint reviews_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);

create table public.tg_chats (
  chat_id bigint not null,
  first_name text,
  owner_id uuid,
  active boolean default true not null,
  last_report date,
  created_at timestamp with time zone default now() not null,
  constraint tg_chats_pkey PRIMARY KEY (chat_id)
);

create table public.tg_codes (
  code text not null,
  kind text not null,
  owner_id uuid,
  booking_id uuid,
  reservation_id uuid,
  town text,
  max_price integer,
  created_at timestamp with time zone default now() not null,
  constraint tg_codes_pkey PRIMARY KEY (code),
  constraint tg_codes_kind_check CHECK ((kind = ANY (ARRAY['host'::text, 'booking'::text, 'stay'::text, 'alert'::text])))
);

create table public.tg_guest_subs (
  id uuid default gen_random_uuid() not null,
  chat_id bigint not null,
  booking_id uuid,
  reservation_id uuid,
  reminded boolean default false not null,
  review_asked boolean default false not null,
  created_at timestamp with time zone default now() not null,
  constraint tg_guest_subs_chat_id_booking_id_key UNIQUE (chat_id, booking_id),
  constraint tg_guest_subs_chat_id_reservation_id_key UNIQUE (chat_id, reservation_id),
  constraint tg_guest_subs_pkey PRIMARY KEY (id),
  constraint tg_guest_subs_check CHECK (((booking_id IS NULL) <> (reservation_id IS NULL)))
);

create table public.tonight_offers (
  id uuid default gen_random_uuid() not null,
  property_id uuid not null,
  offer_date date not null,
  price integer not null,
  rooms_left integer default 1 not null,
  latest_checkin text default '11:59 PM'::text,
  created_at timestamp with time zone default now(),
  auto boolean default false not null,
  constraint tonight_offers_pkey PRIMARY KEY (id)
);

-- ========== Foreign keys ==========
alter table public.admins add constraint admins_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.autopilot add constraint autopilot_property_id_fkey FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE;
alter table public.blocked_nights add constraint blocked_nights_property_id_fkey FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE;
alter table public.bookings add constraint bookings_offer_id_fkey FOREIGN KEY (offer_id) REFERENCES tonight_offers(id) ON DELETE CASCADE;
alter table public.deal_alert_sent add constraint deal_alert_sent_alert_id_fkey FOREIGN KEY (alert_id) REFERENCES deal_alerts(id) ON DELETE CASCADE;
alter table public.deal_alert_sent add constraint deal_alert_sent_offer_id_fkey FOREIGN KEY (offer_id) REFERENCES tonight_offers(id) ON DELETE CASCADE;
alter table public.deal_alerts add constraint deal_alerts_chat_id_fkey FOREIGN KEY (chat_id) REFERENCES tg_chats(chat_id) ON DELETE CASCADE;
alter table public.payments add constraint payments_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE;
alter table public.payments add constraint payments_reservation_id_fkey FOREIGN KEY (reservation_id) REFERENCES reservations(id) ON DELETE CASCADE;
alter table public.properties add constraint properties_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id);
alter table public.property_contacts add constraint property_contacts_property_id_fkey FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE;
alter table public.reservations add constraint reservations_property_id_fkey FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE;
alter table public.review_summaries add constraint review_summaries_property_id_fkey FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE;
alter table public.reviews add constraint reviews_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE;
alter table public.reviews add constraint reviews_property_id_fkey FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE;
alter table public.reviews add constraint reviews_reservation_id_fkey FOREIGN KEY (reservation_id) REFERENCES reservations(id) ON DELETE CASCADE;
alter table public.tg_chats add constraint tg_chats_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.tg_codes add constraint tg_codes_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE;
alter table public.tg_codes add constraint tg_codes_reservation_id_fkey FOREIGN KEY (reservation_id) REFERENCES reservations(id) ON DELETE CASCADE;
alter table public.tg_guest_subs add constraint tg_guest_subs_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE;
alter table public.tg_guest_subs add constraint tg_guest_subs_chat_id_fkey FOREIGN KEY (chat_id) REFERENCES tg_chats(chat_id) ON DELETE CASCADE;
alter table public.tg_guest_subs add constraint tg_guest_subs_reservation_id_fkey FOREIGN KEY (reservation_id) REFERENCES reservations(id) ON DELETE CASCADE;
alter table public.tonight_offers add constraint tonight_offers_property_id_fkey FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE;

-- ========== Indexes ==========
CREATE UNIQUE INDEX reviews_reservation_id_key ON public.reviews USING btree (reservation_id);
CREATE INDEX reservations_property_dates ON public.reservations USING btree (property_id, check_in, check_out);

-- ========== Functions ==========
CREATE OR REPLACE FUNCTION public.accept_booking(p_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.add_review(p_booking uuid, p_rating integer, p_comment text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.add_stay_review(p_reservation uuid, p_rating integer, p_comment text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.alert_owner()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
begin
  perform net.http_post(
    url := 'https://imzwlmsabtitlmjkhnah.supabase.co/functions/v1/notify-owner',
    body := jsonb_build_object('kind', tg_argv[0], 'id', new.id),
    headers := '{"Content-Type":"application/json"}'::jsonb
  );
  return new;
exception when others then
  return new; -- an alert problem must never block a booking
end;
$function$
;

CREATE OR REPLACE FUNCTION public.answer_reservation(p_id uuid, p_accept boolean)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
end; $function$
;

CREATE OR REPLACE FUNCTION public.autopilot_validate()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare m text[]; h numeric;
begin
  m := regexp_match(new.latest_checkin, '^(\d{1,2}):(\d{2})\s*(AM|PM)$', 'i');
  if m is null then raise exception 'Please choose a valid check-in time.'; end if;
  h := (m[1]::int % 12) + m[2]::int / 60.0 + case when upper(m[3]) = 'PM' then 12 else 0 end;
  if h < 6 then h := h + 24; end if;
  if h - new.post_hour < 1 then
    raise exception 'Please pick a check-in deadline at least 1 hour after your posting time.';
  end if;
  new.updated_at := now();
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.available_places(p_town text, p_in date, p_out date, p_guests integer)
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select p.id from properties p
  where p.approved and p.town = p_town and p.max_guests >= greatest(p_guests, 1)
    and not exists (select 1 from blocked_nights b where b.property_id = p.id and b.night >= p_in and b.night < p_out)
    and not exists (select 1 from reservations r where r.property_id = p.id and r.status = 'confirmed'
                    and r.check_in < p_out and r.check_out > p_in);
$function$
;

CREATE OR REPLACE FUNCTION public.bump_assistant_usage(p_visitor text)
 RETURNS TABLE(mine integer, everyone integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  d date := (now() at time zone 'Asia/Kolkata')::date;
  m integer;
begin
  insert into assistant_usage(day, visitor, count) values (d, p_visitor, 1)
  on conflict (day, visitor) do update set count = assistant_usage.count + 1
  returning count into m;
  delete from assistant_usage where day < d - 7;
  return query select m, (select coalesce(sum(count), 0)::integer from assistant_usage where day = d);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.call_payments_refund(p_payment uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
begin
  perform net.http_post(
    url := 'https://imzwlmsabtitlmjkhnah.supabase.co/functions/v1/payments',
    body := jsonb_build_object('action', 'refund', 'payment', p_payment),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 20000);
exception when others then
  null; -- the housekeeping job retries
end; $function$
;

CREATE OR REPLACE FUNCTION public.cancel_booking(p_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.cancel_reservation(p_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s text;
begin
  select status into s from reservations where id = p_id for update;
  if not found then return 'not_found'; end if;
  if s not in ('pending','confirmed') then return s; end if;
  update reservations set status = 'cancelled' where id = p_id;
  return 'cancelled';
end; $function$
;

CREATE OR REPLACE FUNCTION public.create_tg_code(p_kind text, p_target uuid DEFAULT NULL::uuid, p_town text DEFAULT NULL::text, p_max_price integer DEFAULT NULL::integer)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare c text := encode(gen_random_bytes(9), 'hex');
begin
  delete from tg_codes where created_at < now() - interval '1 day';
  if p_kind = 'host' then
    if auth.uid() is null then raise exception 'Please log in first.'; end if;
    insert into tg_codes(code, kind, owner_id) values (c, 'host', auth.uid());
  elsif p_kind = 'booking' then
    if not exists (select 1 from bookings where id = p_target and status <> 'awaiting_payment') then raise exception 'Booking not found.'; end if;
    insert into tg_codes(code, kind, booking_id) values (c, 'booking', p_target);
  elsif p_kind = 'stay' then
    if not exists (select 1 from reservations where id = p_target and status <> 'awaiting_payment') then raise exception 'Stay not found.'; end if;
    insert into tg_codes(code, kind, reservation_id) values (c, 'stay', p_target);
  elsif p_kind = 'alert' then
    if coalesce(length(trim(p_town)), 0) not between 2 and 60 then raise exception 'Pick a place first.'; end if;
    if coalesce(p_max_price, 0) not between 100 and 100000 then raise exception 'Pick a price between ₹100 and ₹1,00,000.'; end if;
    insert into tg_codes(code, kind, town, max_price) values (c, 'alert', trim(p_town), p_max_price);
  else
    raise exception 'Unknown link type.';
  end if;
  return c;
end $function$
;

CREATE OR REPLACE FUNCTION public.get_booking(p_id uuid)
 RETURNS TABLE(status text, guest_name text, arrival_time text, offer_date date, price integer, property_id uuid, property_name text, town text, address text, owner_phone text, reviewed boolean, guests integer, photo text, pay_total integer, pay_fee integer, pay_status text, pay_mode text, refund_amount integer, refund_note text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.get_reservation(p_id uuid)
 RETURNS TABLE(status text, guest_name text, arrival_time text, check_in date, check_out date, guests integer, nightly_price integer, total_price integer, property_id uuid, property_name text, town text, address text, owner_phone text, photo text, started boolean, reviewed boolean, pay_total integer, pay_fee integer, pay_status text, pay_mode text, refund_amount integer, refund_note text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.host_answer(p_kind text, p_id uuid, p_owner uuid, p_accept boolean)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare b record; r record; left_now int;
begin
  if p_kind = 'booking' then
    select bk.*, p.owner_id into b from bookings bk
      join tonight_offers o on o.id = bk.offer_id join properties p on p.id = o.property_id
      where bk.id = p_id for update of bk;
    if not found or b.owner_id <> p_owner then return 'not_allowed'; end if;
    if b.status <> 'pending' then return b.status; end if;
    if not p_accept then update bookings set status = 'rejected' where id = p_id; return 'rejected'; end if;
    update tonight_offers set rooms_left = rooms_left - 1 where id = b.offer_id and rooms_left > 0 returning rooms_left into left_now;
    if left_now is null then return 'full'; end if;
    update bookings set status = 'confirmed' where id = p_id;
    return 'confirmed';
  else
    select rv.*, p.owner_id into r from reservations rv join properties p on p.id = rv.property_id
      where rv.id = p_id for update of rv;
    if not found or r.owner_id <> p_owner then return 'not_allowed'; end if;
    if r.status <> 'pending' then return r.status; end if;
    if not p_accept then update reservations set status = 'rejected' where id = p_id; return 'rejected'; end if;
    if exists (select 1 from unavailable_nights(r.property_id, r.check_in, r.check_out)) then return 'dates_taken'; end if;
    update reservations set status = 'confirmed' where id = p_id;
    return 'confirmed';
  end if;
end $function$
;

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from admins where user_id = auth.uid());
$function$
;

CREATE OR REPLACE FUNCTION public.new_booking_pending()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  new.status := 'awaiting_payment';
  return new;
end; $function$
;

CREATE OR REPLACE FUNCTION public.payments_housekeeping()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  night date := (now() at time zone 'Asia/Kolkata' - interval '6 hours')::date;
  today date := (now() at time zone 'Asia/Kolkata')::date;
  p record;
begin
  -- paid tonight requests the host never answered, once that night is over
  update bookings b set status = 'expired'
  from tonight_offers o
  where o.id = b.offer_id and b.status = 'pending' and o.offer_date < night;
  -- paid stay requests still unanswered on check-in day
  update reservations set status = 'expired' where status = 'pending' and check_in <= today;
  -- checkouts abandoned before paying
  delete from bookings where status = 'awaiting_payment' and created_at < now() - interval '45 minutes';
  delete from reservations where status = 'awaiting_payment' and created_at < now() - interval '45 minutes';
  -- retry refunds that didn't go through
  for p in select id from payments where status = 'refund_pending' limit 50 loop
    perform call_payments_refund(p.id);
  end loop;
end; $function$
;

CREATE OR REPLACE FUNCTION public.places_needing_summary(p_limit integer DEFAULT 5)
 RETURNS TABLE(property_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select r.property_id from reviews r
  left join review_summaries s on s.property_id = r.property_id
  where length(coalesce(r.comment, '')) > 3
  group by r.property_id, s.review_count
  having count(*) >= 2 and count(*) <> coalesce(s.review_count, -1)
  limit p_limit;
$function$
;

CREATE OR REPLACE FUNCTION public.protect_approved()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.refund_on_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  pay payments%rowtype;
  amt integer;
begin
  if new.status = old.status or new.status not in ('rejected','cancelled','expired') then return new; end if;
  if tg_table_name = 'bookings' then
    select * into pay from payments where booking_id = new.id for update;
  else
    select * into pay from payments where reservation_id = new.id for update;
  end if;
  if not found or pay.status <> 'paid' then return new; end if;
  amt := case when new.status = 'cancelled' and old.status = 'confirmed' then pay.room_amount else pay.total end;
  update payments set status = 'refund_pending', refund_amount = amt,
    refund_note = case new.status
      when 'rejected' then 'Host declined'
      when 'expired' then 'Host did not answer in time'
      else case when old.status = 'confirmed' then 'Guest cancelled after confirmation (booking fee kept)' else 'Guest cancelled before confirmation' end
    end
  where id = pay.id;
  perform call_payments_refund(pay.id);
  return new;
end; $function$
;

CREATE OR REPLACE FUNCTION public.reservation_before_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  new.status := 'awaiting_payment';
  new.nightly_price := pr.normal_price;
  new.total_price := pr.normal_price * nights;
  new.created_at := now();
  return new;
end; $function$
;

CREATE OR REPLACE FUNCTION public.review_summary_refresh()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform net.http_post(
    url := 'https://imzwlmsabtitlmjkhnah.supabase.co/functions/v1/ai-tools',
    body := jsonb_build_object('action', 'summarize', 'property', new.property_id),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 30000);
  return new;
exception when others then return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.roll_sample_offers()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.run_autopilot()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  now_ist timestamp := now() at time zone 'Asia/Kolkata';
  night date := ((now() at time zone 'Asia/Kolkata') - interval '6 hours')::date;
  a record; new_id uuid; n int := 0;
begin
  if now_ist::time < time '12:00' then return 0; end if;
  for a in
    select ap.*, p.normal_price, p.property_type, p.owner_id
    from autopilot ap join properties p on p.id = ap.property_id
    where ap.enabled and p.approved and extract(hour from now_ist) >= ap.post_hour
      and (ap.last_posted is null or ap.last_posted < night)
  loop
    update autopilot set last_posted = night where property_id = a.property_id;
    continue when exists (select 1 from tonight_offers where property_id = a.property_id and offer_date = night);
    continue when exists (select 1 from unavailable_nights(a.property_id, night, night + 1));
    insert into tonight_offers(property_id, offer_date, price, rooms_left, latest_checkin, auto)
    values (a.property_id, night,
            greatest(100, round(a.normal_price * (100 - a.discount_pct) / 100.0)::int),
            case when a.property_type in ('farmhouse', 'villa') then 1 else a.rooms end,
            a.latest_checkin, true)
    returning id into new_id;
    n := n + 1;
    if exists (select 1 from tg_chats where owner_id = a.owner_id and active) then
      perform tg_notify('autopilot', 'offer', new_id);
    end if;
  end loop;
  return n;
end $function$
;

CREATE OR REPLACE FUNCTION public.tg_host_connected()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from tg_chats where owner_id = auth.uid() and active);
$function$
;

CREATE OR REPLACE FUNCTION public.tg_host_disconnect()
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  update tg_chats set owner_id = null where owner_id = auth.uid();
$function$
;

CREATE OR REPLACE FUNCTION public.tg_notify(p_action text, p_kind text DEFAULT NULL::text, p_id uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform net.http_post(
    url := 'https://imzwlmsabtitlmjkhnah.supabase.co/functions/v1/telegram',
    body := jsonb_build_object('action', p_action, 'kind', p_kind, 'id', p_id),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 20000);
exception when others then null;
end $function$
;

CREATE OR REPLACE FUNCTION public.tg_on_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  kind text := case when tg_table_name = 'bookings' then 'booking' else 'stay' end;
  owner uuid;
begin
  if new.status is not distinct from old.status then return new; end if;
  if old.status = 'awaiting_payment' and new.status = 'pending' then
    if tg_table_name = 'bookings' then
      select p.owner_id into owner from tonight_offers o join properties p on p.id = o.property_id where o.id = new.offer_id;
    else
      select owner_id into owner from properties where id = new.property_id;
    end if;
    if exists (select 1 from tg_chats where owner_id = owner and active) then
      perform tg_notify('host_new', kind, new.id);
    end if;
  elsif new.status in ('confirmed', 'rejected', 'expired', 'cancelled') then
    if exists (select 1 from tg_guest_subs s where (kind = 'booking' and s.booking_id = new.id) or (kind = 'stay' and s.reservation_id = new.id)) then
      perform tg_notify('guest_status', kind, new.id);
    end if;
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.unavailable_nights(p_property uuid, p_from date, p_to date)
 RETURNS SETOF date
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select night from blocked_nights where property_id = p_property and night >= p_from and night < p_to
  union
  select d::date from reservations r,
    generate_series(greatest(r.check_in, p_from), least(r.check_out, p_to) - 1, interval '1 day') d
  where r.property_id = p_property and r.status = 'confirmed' and r.check_in < p_to and r.check_out > p_from;
$function$
;

-- ========== Triggers ==========
CREATE TRIGGER autopilot_validate BEFORE INSERT OR UPDATE ON public.autopilot FOR EACH ROW EXECUTE FUNCTION autopilot_validate();
CREATE TRIGGER booking_alert_owner AFTER UPDATE OF status ON public.bookings FOR EACH ROW WHEN (((old.status = 'awaiting_payment'::text) AND (new.status = 'pending'::text))) EXECUTE FUNCTION alert_owner('booking');
CREATE TRIGGER booking_refund AFTER UPDATE OF status ON public.bookings FOR EACH ROW EXECUTE FUNCTION refund_on_status();
CREATE TRIGGER booking_tg AFTER UPDATE OF status ON public.bookings FOR EACH ROW EXECUTE FUNCTION tg_on_status();
CREATE TRIGGER new_booking_pending BEFORE INSERT ON public.bookings FOR EACH ROW EXECUTE FUNCTION new_booking_pending();
CREATE TRIGGER protect_approved BEFORE INSERT OR UPDATE ON public.properties FOR EACH ROW EXECUTE FUNCTION protect_approved();
CREATE TRIGGER reservation_alert_owner AFTER UPDATE OF status ON public.reservations FOR EACH ROW WHEN (((old.status = 'awaiting_payment'::text) AND (new.status = 'pending'::text))) EXECUTE FUNCTION alert_owner('reservation');
CREATE TRIGGER reservation_before_insert BEFORE INSERT ON public.reservations FOR EACH ROW EXECUTE FUNCTION reservation_before_insert();
CREATE TRIGGER reservation_refund AFTER UPDATE OF status ON public.reservations FOR EACH ROW EXECUTE FUNCTION refund_on_status();
CREATE TRIGGER reservation_tg AFTER UPDATE OF status ON public.reservations FOR EACH ROW EXECUTE FUNCTION tg_on_status();
CREATE TRIGGER review_summary_refresh AFTER INSERT ON public.reviews FOR EACH ROW EXECUTE FUNCTION review_summary_refresh();

-- ========== Row level security ==========
alter table public.admins enable row level security;
alter table public.assistant_usage enable row level security;
alter table public.autopilot enable row level security;
alter table public.blocked_nights enable row level security;
alter table public.bookings enable row level security;
alter table public.deal_alert_sent enable row level security;
alter table public.deal_alerts enable row level security;
alter table public.payments enable row level security;
alter table public.properties enable row level security;
alter table public.property_contacts enable row level security;
alter table public.reservations enable row level security;
alter table public.review_summaries enable row level security;
alter table public.reviews enable row level security;
alter table public.tg_chats enable row level security;
alter table public.tg_codes enable row level security;
alter table public.tg_guest_subs enable row level security;
alter table public.tonight_offers enable row level security;

create policy "Admins can see admins" on public.admins as PERMISSIVE for SELECT to authenticated
  using ((user_id = auth.uid()));

create policy "owners manage autopilot" on public.autopilot as PERMISSIVE for ALL to public
  using ((EXISTS ( SELECT 1
   FROM properties p
  WHERE ((p.id = autopilot.property_id) AND (p.owner_id = auth.uid())))))
  with check ((EXISTS ( SELECT 1
   FROM properties p
  WHERE ((p.id = autopilot.property_id) AND (p.owner_id = auth.uid())))));

create policy "Anyone can see blocked nights" on public.blocked_nights as PERMISSIVE for SELECT to anon, authenticated
  using (true);

create policy "Owners manage blocked nights" on public.blocked_nights as PERMISSIVE for ALL to authenticated
  using ((EXISTS ( SELECT 1
   FROM properties p
  WHERE ((p.id = blocked_nights.property_id) AND (p.owner_id = auth.uid())))))
  with check ((EXISTS ( SELECT 1
   FROM properties p
  WHERE ((p.id = blocked_nights.property_id) AND (p.owner_id = auth.uid())))));

create policy "Admins see all bookings" on public.bookings as PERMISSIVE for SELECT to authenticated
  using (is_admin());

create policy "owners answer their bookings" on public.bookings as PERMISSIVE for UPDATE to public
  using (((status <> 'awaiting_payment'::text) AND (EXISTS ( SELECT 1
   FROM (tonight_offers o
     JOIN properties p ON ((p.id = o.property_id)))
  WHERE ((o.id = bookings.offer_id) AND (p.owner_id = auth.uid()))))));

create policy "owners see their bookings" on public.bookings as PERMISSIVE for SELECT to public
  using (((status <> 'awaiting_payment'::text) AND (EXISTS ( SELECT 1
   FROM (tonight_offers o
     JOIN properties p ON ((p.id = o.property_id)))
  WHERE ((o.id = bookings.offer_id) AND (p.owner_id = auth.uid()))))));

create policy "Admins see all payments" on public.payments as PERMISSIVE for SELECT to public
  using (is_admin());

create policy "Owners see payments for their places" on public.payments as PERMISSIVE for SELECT to public
  using (((EXISTS ( SELECT 1
   FROM ((bookings b
     JOIN tonight_offers o ON ((o.id = b.offer_id)))
     JOIN properties p ON ((p.id = o.property_id)))
  WHERE ((b.id = payments.booking_id) AND (p.owner_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM (reservations r
     JOIN properties p ON ((p.id = r.property_id)))
  WHERE ((r.id = payments.reservation_id) AND (p.owner_id = auth.uid()))))));

create policy "Admins see all properties" on public.properties as PERMISSIVE for SELECT to authenticated
  using (is_admin());

create policy "Admins update all properties" on public.properties as PERMISSIVE for UPDATE to authenticated
  using (is_admin())
  with check (is_admin());

create policy "owners add own property" on public.properties as PERMISSIVE for INSERT to public
  with check ((owner_id = auth.uid()));

create policy "owners edit own property" on public.properties as PERMISSIVE for UPDATE to public
  using ((owner_id = auth.uid()));

create policy "see approved or own properties" on public.properties as PERMISSIVE for SELECT to public
  using (((approved = true) OR (owner_id = auth.uid())));

create policy "Admins see all contacts" on public.property_contacts as PERMISSIVE for SELECT to authenticated
  using (is_admin());

create policy "Owner manages own contact" on public.property_contacts as PERMISSIVE for ALL to authenticated
  using ((EXISTS ( SELECT 1
   FROM properties p
  WHERE ((p.id = property_contacts.property_id) AND (p.owner_id = auth.uid())))))
  with check ((EXISTS ( SELECT 1
   FROM properties p
  WHERE ((p.id = property_contacts.property_id) AND (p.owner_id = auth.uid())))));

create policy "Admins see all stay requests" on public.reservations as PERMISSIVE for SELECT to authenticated
  using (is_admin());

create policy "Owners see their stay requests" on public.reservations as PERMISSIVE for SELECT to public
  using (((status <> 'awaiting_payment'::text) AND (EXISTS ( SELECT 1
   FROM properties p
  WHERE ((p.id = reservations.property_id) AND (p.owner_id = auth.uid()))))));

create policy "anyone can read review summaries" on public.review_summaries as PERMISSIVE for SELECT to public
  using (true);

create policy "Anyone can read reviews" on public.reviews as PERMISSIVE for SELECT to anon, authenticated
  using (true);

create policy "anyone can see offers" on public.tonight_offers as PERMISSIVE for SELECT to public
  using (true);

create policy "owners manage own offers" on public.tonight_offers as PERMISSIVE for ALL to public
  using ((EXISTS ( SELECT 1
   FROM properties p
  WHERE ((p.id = tonight_offers.property_id) AND (p.owner_id = auth.uid())))))
  with check ((EXISTS ( SELECT 1
   FROM properties p
  WHERE ((p.id = tonight_offers.property_id) AND (p.owner_id = auth.uid())))));

-- ========== Who may call which function from the website ==========
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.add_review(p_booking uuid, p_rating integer, p_comment text) to anon;
grant execute on function public.available_places(p_town text, p_in date, p_out date, p_guests integer) to anon;
grant execute on function public.is_admin() to anon;
grant execute on function public.cancel_booking(p_id uuid) to anon;
grant execute on function public.unavailable_nights(p_property uuid, p_from date, p_to date) to anon;
grant execute on function public.cancel_reservation(p_id uuid) to anon;
grant execute on function public.add_stay_review(p_reservation uuid, p_rating integer, p_comment text) to anon;
grant execute on function public.get_booking(p_id uuid) to anon;
grant execute on function public.get_reservation(p_id uuid) to anon;
grant execute on function public.create_tg_code(p_kind text, p_target uuid, p_town text, p_max_price integer) to anon;
grant execute on function public.tg_host_connected() to anon;
grant execute on function public.tg_on_status() to anon;
grant execute on function public.review_summary_refresh() to anon;
grant execute on function public.autopilot_validate() to anon;
grant execute on function public.add_review(p_booking uuid, p_rating integer, p_comment text) to authenticated;
grant execute on function public.available_places(p_town text, p_in date, p_out date, p_guests integer) to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.cancel_booking(p_id uuid) to authenticated;
grant execute on function public.accept_booking(p_id uuid) to authenticated;
grant execute on function public.unavailable_nights(p_property uuid, p_from date, p_to date) to authenticated;
grant execute on function public.cancel_reservation(p_id uuid) to authenticated;
grant execute on function public.answer_reservation(p_id uuid, p_accept boolean) to authenticated;
grant execute on function public.add_stay_review(p_reservation uuid, p_rating integer, p_comment text) to authenticated;
grant execute on function public.get_booking(p_id uuid) to authenticated;
grant execute on function public.get_reservation(p_id uuid) to authenticated;
grant execute on function public.create_tg_code(p_kind text, p_target uuid, p_town text, p_max_price integer) to authenticated;
grant execute on function public.tg_host_connected() to authenticated;
grant execute on function public.tg_host_disconnect() to authenticated;
grant execute on function public.tg_on_status() to authenticated;
grant execute on function public.review_summary_refresh() to authenticated;
grant execute on function public.autopilot_validate() to authenticated;

-- ========== Scheduled jobs (pg_cron) ==========
select cron.schedule('autopilot-deals', '*/15 * * * *', 'select run_autopilot()');
select cron.schedule('payments-housekeeping', '*/10 * * * *', 'select public.payments_housekeeping()');
select cron.schedule('roll-sample-offers', '5 1 * * *', 'select public.roll_sample_offers()');
select cron.schedule('telegram-tick', '*/30 * * * *', 'select tg_notify(''tick'')');
