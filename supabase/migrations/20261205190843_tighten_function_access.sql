-- Applied 2026-12-05
alter function public.new_booking_pending() set search_path = public;
revoke execute on function public.protect_approved() from public, anon, authenticated;
revoke execute on function public.new_booking_pending() from public, anon, authenticated;
revoke execute on function public.accept_booking(uuid) from public, anon;
grant execute on function public.accept_booking(uuid) to authenticated;
