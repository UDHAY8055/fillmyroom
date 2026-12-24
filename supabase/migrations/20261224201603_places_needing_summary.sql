-- Applied 2026-12-24
create or replace function places_needing_summary(p_limit int default 5)
returns table(property_id uuid) language sql stable security definer set search_path = public as $$
  select r.property_id from reviews r
  left join review_summaries s on s.property_id = r.property_id
  where length(coalesce(r.comment, '')) > 3
  group by r.property_id, s.review_count
  having count(*) >= 2 and count(*) <> coalesce(s.review_count, -1)
  limit p_limit;
$$;
revoke execute on function places_needing_summary(int) from public, anon, authenticated;
