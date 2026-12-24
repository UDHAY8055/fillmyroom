-- Applied 2026-12-05
create extension if not exists pg_net with schema extensions;

alter table public.bookings add column if not exists notified_at timestamptz;
alter table public.reservations add column if not exists notified_at timestamptz;
-- existing rows are old news: never email them
update public.bookings set notified_at = created_at where notified_at is null;
update public.reservations set notified_at = created_at where notified_at is null;

create or replace function public.alert_owner()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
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
$$;
revoke execute on function public.alert_owner() from public, anon, authenticated;

drop trigger if exists booking_alert_owner on public.bookings;
create trigger booking_alert_owner after insert on public.bookings
  for each row execute function public.alert_owner('booking');

drop trigger if exists reservation_alert_owner on public.reservations;
create trigger reservation_alert_owner after insert on public.reservations
  for each row execute function public.alert_owner('reservation');
