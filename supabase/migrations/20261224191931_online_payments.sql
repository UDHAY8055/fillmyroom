-- Applied 2026-12-24
-- 1) New statuses: awaiting_payment (created, not yet paid; hosts don't see it) and expired (host never answered)
alter table public.bookings drop constraint bookings_status_check;
alter table public.bookings add constraint bookings_status_check
  check (status in ('awaiting_payment','pending','confirmed','rejected','cancelled','expired'));
alter table public.reservations drop constraint reservations_status_check;
alter table public.reservations add constraint reservations_status_check
  check (status in ('awaiting_payment','pending','confirmed','rejected','cancelled','expired'));

-- 2) Payments: one row per booking or stay request
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid unique references public.bookings(id) on delete cascade,
  reservation_id uuid unique references public.reservations(id) on delete cascade,
  room_amount integer not null check (room_amount >= 0), -- rupees, goes to the host
  fee integer not null check (fee >= 0),                 -- rupees, FillMyRoom booking fee
  total integer not null check (total >= 0),             -- rupees charged to the guest
  mode text not null default 'razorpay' check (mode in ('razorpay','demo')),
  order_id text unique,
  payment_id text,
  status text not null default 'created'
    check (status in ('created','paid','refund_pending','refunded','refund_failed')),
  refund_amount integer,
  refund_id text,
  refund_note text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  refunded_at timestamptz,
  constraint payments_one_target check (num_nonnulls(booking_id, reservation_id) = 1)
);
alter table public.payments enable row level security;
drop policy if exists "Owners see payments for their places" on public.payments;
create policy "Owners see payments for their places" on public.payments for select using (
  exists (select 1 from bookings b join tonight_offers o on o.id = b.offer_id join properties p on p.id = o.property_id
          where b.id = payments.booking_id and p.owner_id = auth.uid())
  or exists (select 1 from reservations r join properties p on p.id = r.property_id
             where r.id = payments.reservation_id and p.owner_id = auth.uid())
);
drop policy if exists "Admins see all payments" on public.payments;
create policy "Admins see all payments" on public.payments for select using (is_admin());

-- 3) New rows start unpaid; only the payments server function creates them now
create or replace function public.new_booking_pending()
returns trigger language plpgsql set search_path = public as $$
begin
  new.status := 'awaiting_payment';
  return new;
end; $$;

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
  new.status := 'awaiting_payment';
  new.nightly_price := pr.normal_price;
  new.total_price := pr.normal_price * nights;
  new.created_at := now();
  return new;
end; $$;

drop policy if exists "anyone can request a booking" on public.bookings;
drop policy if exists "Anyone can request a stay" on public.reservations;

-- 4) Hosts only see (and answer) paid requests
drop policy if exists "owners see their bookings" on public.bookings;
create policy "owners see their bookings" on public.bookings for select using (
  status <> 'awaiting_payment' and exists (
    select 1 from tonight_offers o join properties p on p.id = o.property_id
    where o.id = bookings.offer_id and p.owner_id = auth.uid()));
drop policy if exists "owners answer their bookings" on public.bookings;
create policy "owners answer their bookings" on public.bookings for update using (
  status <> 'awaiting_payment' and exists (
    select 1 from tonight_offers o join properties p on p.id = o.property_id
    where o.id = bookings.offer_id and p.owner_id = auth.uid()));
drop policy if exists "Owners see their stay requests" on public.reservations;
create policy "Owners see their stay requests" on public.reservations for select using (
  status <> 'awaiting_payment' and exists (
    select 1 from properties p where p.id = reservations.property_id and p.owner_id = auth.uid()));

-- 5) Email the owner when a request is PAID (not when it's created)
drop trigger if exists booking_alert_owner on public.bookings;
create trigger booking_alert_owner after update of status on public.bookings
  for each row when (old.status = 'awaiting_payment' and new.status = 'pending')
  execute function public.alert_owner('booking');
drop trigger if exists reservation_alert_owner on public.reservations;
create trigger reservation_alert_owner after update of status on public.reservations
  for each row when (old.status = 'awaiting_payment' and new.status = 'pending')
  execute function public.alert_owner('reservation');

-- 6) Refund rules when a paid request ends without a stay
--    host declines / never answers / guest cancels before confirmation -> full refund
--    guest cancels after the host confirmed -> room price back, booking fee kept
create or replace function public.call_payments_refund(p_payment uuid)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(
    url := 'https://imzwlmsabtitlmjkhnah.supabase.co/functions/v1/payments',
    body := jsonb_build_object('action', 'refund', 'payment', p_payment),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 20000);
exception when others then
  null; -- the housekeeping job retries
end; $$;

create or replace function public.refund_on_status()
returns trigger language plpgsql security definer set search_path = public as $$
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
end; $$;

drop trigger if exists booking_refund on public.bookings;
create trigger booking_refund after update of status on public.bookings
  for each row execute function public.refund_on_status();
drop trigger if exists reservation_refund on public.reservations;
create trigger reservation_refund after update of status on public.reservations
  for each row execute function public.refund_on_status();

-- 7) Housekeeping every 10 minutes
create or replace function public.payments_housekeeping()
returns void language plpgsql security definer set search_path = public as $$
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
end; $$;

revoke execute on function public.call_payments_refund(uuid) from public, anon, authenticated;
revoke execute on function public.refund_on_status() from public, anon, authenticated;
revoke execute on function public.payments_housekeeping() from public, anon, authenticated;

select cron.unschedule('payments-housekeeping') where exists (select 1 from cron.job where jobname = 'payments-housekeeping');
select cron.schedule('payments-housekeeping', '*/10 * * * *', $$select public.payments_housekeeping()$$);
