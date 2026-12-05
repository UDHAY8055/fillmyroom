import { supabase } from "@/lib/supabase";

export type Rating = { avg: number; count: number };

// Average stars for many places at once
export async function fetchRatings(propertyIds: string[]): Promise<Map<string, Rating>> {
  const map = new Map<string, Rating>();
  if (propertyIds.length === 0) return map;
  const { data } = await supabase
    .from("property_ratings")
    .select("property_id, avg_rating, review_count")
    .in("property_id", propertyIds);
  (data ?? []).forEach((r: { property_id: string; avg_rating: number; review_count: number }) =>
    map.set(r.property_id, { avg: Number(r.avg_rating), count: r.review_count })
  );
  return map;
}

export const ratingText = (r?: Rating | null) =>
  r && r.count > 0 ? `★ ${r.avg.toFixed(2)} (${r.count})` : "★ New";
