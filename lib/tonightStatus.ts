import { supabase } from "@/lib/supabase";
import { checkinPassed } from "@/lib/night";

// Why a place isn't bookable tonight: its tonight deal is full, or its check-in time has passed.
// Places with no entry simply weren't posted tonight. Call only in effects/handlers.
export type TonightStatus = "sold_out" | "closed";

export async function tonightStatuses(ids: string[], night: string): Promise<Map<string, TonightStatus>> {
  const out = new Map<string, TonightStatus>();
  if (!ids.length) return out;
  const { data } = await supabase
    .from("tonight_offers")
    .select("property_id, rooms_left, latest_checkin")
    .in("property_id", ids.slice(0, 200))
    .eq("offer_date", night);
  for (const o of (data ?? []) as { property_id: string; rooms_left: number; latest_checkin: string }[]) {
    if (o.rooms_left <= 0) out.set(o.property_id, "sold_out");
    else if (checkinPassed(o.latest_checkin, night)) {
      if (out.get(o.property_id) !== "sold_out") out.set(o.property_id, "closed");
    }
  }
  return out;
}
