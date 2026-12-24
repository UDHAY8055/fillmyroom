-- Applied 2026-12-24
-- Counts AI assistant messages per visitor per day (visitor = hashed IP, no message text stored)
create table if not exists public.assistant_usage (
  day date not null,
  visitor text not null,
  count integer not null default 0,
  primary key (day, visitor)
);
alter table public.assistant_usage enable row level security; -- no policies: only the server can touch it

create or replace function public.bump_assistant_usage(p_visitor text)
returns table(mine integer, everyone integer)
language plpgsql
security definer
set search_path = public
as $$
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
$$;
revoke execute on function public.bump_assistant_usage(text) from public, anon, authenticated;
