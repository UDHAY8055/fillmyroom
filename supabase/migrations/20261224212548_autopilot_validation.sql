-- Applied 2026-12-24
update autopilot set discount_pct = 50 where discount_pct > 50;
alter table autopilot drop constraint if exists autopilot_discount_pct_check;
alter table autopilot add constraint autopilot_discount_pct_check check (discount_pct between 10 and 50);

-- The last check-in must be at least 1 hour after the posting time (check-in after midnight counts as the same night)
create or replace function autopilot_validate() returns trigger language plpgsql set search_path = public as $$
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
end $$;
drop trigger if exists autopilot_validate on autopilot;
create trigger autopilot_validate before insert or update on autopilot for each row execute function autopilot_validate();
