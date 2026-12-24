-- FillMyRoom automations (applied 25 Dec 2026)
-- 1. Autopilot tonight deals   2. AI review summaries   3. Telegram bot (hosts + guests + deal alerts)

-- ---------- 1. Autopilot ----------
create table if not exists autopilot (
  property_id uuid primary key references properties(id) on delete cascade,
  enabled boolean not null default true,
  post_hour int not null default 19 check (post_hour between 12 and 23),   -- IST hour to post
  discount_pct int not null default 40 check (discount_pct between 10 and 70),
  rooms int not null default 1 check (rooms between 1 and 50),
  latest_checkin text not null default '11:59 PM',
  last_posted date,
  updated_at timestamptz not null default now()
);
alter table autopilot enable row level security;
drop policy if exists "owners manage autopilot" on autopilot;
create policy "owners manage autopilot" on autopilot for all
  using (exists (select 1 from properties p where p.id = autopilot.property_id and p.owner_id = auth.uid()))
  with check (exists (select 1 from properties p where p.id = autopilot.property_id and p.owner_id = auth.uid()));

alter table tonight_offers add column if not exists auto boolean not null default false;

-- ---------- 2. AI review summaries ----------
create table if not exists review_summaries (
  property_id uuid primary key references properties(id) on delete cascade,
  summary text not null,
  review_count int not null,
  updated_at timestamptz not null default now()
);
alter table review_summaries enable row level security;
drop policy if exists "anyone can read review summaries" on review_summaries;
create policy "anyone can read review summaries" on review_summaries for select using (true);

-- ---------- 3. Telegram ----------
create table if not exists tg_chats (
  chat_id bigint primary key,
  first_name text,
  owner_id uuid references auth.users(id) on delete set null,  -- set when a host connects
  active boolean not null default true,
  last_report date,
  created_at timestamptz not null default now()
);
create table if not exists tg_codes (
  code text primary key,
  kind text not null check (kind in ('host', 'booking', 'stay', 'alert')),
  owner_id uuid,
  booking_id uuid references bookings(id) on delete cascade,
  reservation_id uuid references reservations(id) on delete cascade,
  town text,
  max_price int,
  created_at timestamptz not null default now()
);
create table if not exists tg_guest_subs (
  id uuid primary key default gen_random_uuid(),
  chat_id bigint not null references tg_chats(chat_id) on delete cascade,
  booking_id uuid references bookings(id) on delete cascade,
  reservation_id uuid references reservations(id) on delete cascade,
  reminded boolean not null default false,
  review_asked boolean not null default false,
  created_at timestamptz not null default now(),
  unique (chat_id, booking_id),
  unique (chat_id, reservation_id),
  check ((booking_id is null) <> (reservation_id is null))
);
create table if not exists deal_alerts (
  id uuid primary key default gen_random_uuid(),
  chat_id bigint not null references tg_chats(chat_id) on delete cascade,
  town text not null,
  max_price int not null check (max_price between 100 and 100000),
  created_at timestamptz not null default now(),
  unique (chat_id, town)
);
create table if not exists deal_alert_sent (
  alert_id uuid not null references deal_alerts(id) on delete cascade,
  offer_id uuid not null references tonight_offers(id) on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (alert_id, offer_id)
);
alter table tg_chats enable row level security;
alter table tg_codes enable row level security;
alter table tg_guest_subs enable row level security;
alter table deal_alerts enable row level security;
alter table deal_alert_sent enable row level security;
-- (no policies: only the server functions touch these)

alter table bookings add column if not exists tg_host_at timestamptz;
alter table reservations add column if not exists tg_host_at timestamptz;

-- Calls the telegram Edge Function (fire-and-forget)
create or replace function tg_notify(p_action text, p_kind text default null, p_id uuid default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://imzwlmsabtitlmjkhnah.supabase.co/functions/v1/telegram',
    body := jsonb_build_object('action', p_action, 'kind', p_kind, 'id', p_id),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 20000);
exception when others then null;
end $$;
revoke execute on function tg_notify(text, text, uuid) from public, anon, authenticated;

-- Creates a one-time code for a t.me/<bot>?start=<code> link
create or replace function create_tg_code(p_kind text, p_target uuid default null, p_town text default null, p_max_price int default null)
returns text language plpgsql security definer set search_path = public, extensions as $$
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
end $$;
grant execute on function create_tg_code(text, uuid, text, int) to anon, authenticated;

-- Is the logged-in host connected to Telegram?
create or replace function tg_host_connected() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from tg_chats where owner_id = auth.uid() and active);
$$;
grant execute on function tg_host_connected() to authenticated;

create or replace function tg_host_disconnect() returns void language sql security definer set search_path = public as $$
  update tg_chats set owner_id = null where owner_id = auth.uid();
$$;
grant execute on function tg_host_disconnect() to authenticated;

-- Accept / decline from Telegram (server only: the function passes the verified host id)
create or replace function host_answer(p_kind text, p_id uuid, p_owner uuid, p_accept boolean)
returns text language plpgsql security definer set search_path = public as $$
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
end $$;
revoke execute on function host_answer(text, uuid, uuid, boolean) from public, anon, authenticated;

-- Telegram events on booking / stay status changes
create or replace function tg_on_status() returns trigger language plpgsql security definer set search_path = public as $$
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
end $$;
drop trigger if exists booking_tg on bookings;
create trigger booking_tg after update of status on bookings for each row execute function tg_on_status();
drop trigger if exists reservation_tg on reservations;
create trigger reservation_tg after update of status on reservations for each row execute function tg_on_status();

-- AI review summary refresh when a review is added
create or replace function review_summary_refresh() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://imzwlmsabtitlmjkhnah.supabase.co/functions/v1/ai-tools',
    body := jsonb_build_object('action', 'summarize', 'property', new.property_id),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 30000);
  return new;
exception when others then return new;
end $$;
drop trigger if exists review_summary_refresh on reviews;
create trigger review_summary_refresh after insert on reviews for each row execute function review_summary_refresh();

-- Autopilot: every 15 min, post tonight's deal for places whose posting hour has come
create or replace function run_autopilot() returns int language plpgsql security definer set search_path = public as $$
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
end $$;
revoke execute on function run_autopilot() from public, anon, authenticated;

select cron.unschedule(jobname) from cron.job where jobname in ('autopilot-deals', 'telegram-tick');
select cron.schedule('autopilot-deals', '*/15 * * * *', 'select run_autopilot()');
-- Telegram tick: morning reports, arrival reminders, review requests, deal alerts
select cron.schedule('telegram-tick', '*/30 * * * *', $$select tg_notify('tick')$$);
