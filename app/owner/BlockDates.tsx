"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { todayDate } from "@/lib/night";
import { addDays } from "@/lib/dates";
import Calendar from "@/components/Calendar";

// Owner: tap nights to close them for planned bookings
export default function BlockDates({ propertyId, refreshKey = 0 }: { propertyId: string; refreshKey?: number }) {
  const [today, setToday] = useState("");
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [booked, setBooked] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const t = todayDate();
    setToday(t);
    const until = addDays(t, 366);
    const [{ data: b }, { data: u }] = await Promise.all([
      supabase.from("blocked_nights").select("night").eq("property_id", propertyId).gte("night", t),
      supabase.rpc("unavailable_nights", { p_property: propertyId, p_from: t, p_to: until }),
    ]);
    const bl = new Set(((b ?? []) as { night: string }[]).map((x) => x.night));
    setBlocked(bl);
    setBooked(new Set(((u ?? []) as string[]).map(String).filter((d) => !bl.has(d))));
  }, [propertyId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  async function toggle(day: string) {
    setMsg("");
    const next = new Set(blocked);
    if (blocked.has(day)) {
      next.delete(day);
      setBlocked(next);
      const { error } = await supabase.from("blocked_nights").delete().eq("property_id", propertyId).eq("night", day);
      if (error) setMsg(error.message);
    } else {
      next.add(day);
      setBlocked(next);
      const { error } = await supabase.from("blocked_nights").insert({ property_id: propertyId, night: day });
      if (error) setMsg(error.message);
    }
  }

  return (
    <div className="rounded-3xl border border-line shadow-[0_6px_20px_rgba(0,0,0,0.06)] p-6">
      <h2 className="text-xl font-semibold">Calendar</h2>
      <p className="text-sm text-muted">
        Tap nights you&apos;re <span className="font-semibold text-clay">full or closed</span> so travellers can&apos;t request them.
        Crossed-out nights are already booked.
      </p>
      <div className="mt-6">
        {today && (
          <>
            <div className="hidden lg:block">
              <Calendar today={today} mode="multi" months={2} selected={blocked} unavailable={booked} onToggle={toggle} />
            </div>
            <div className="lg:hidden">
              <Calendar today={today} mode="multi" months={1} selected={blocked} unavailable={booked} onToggle={toggle} />
            </div>
          </>
        )}
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="w-4 h-4 rounded-full bg-clay inline-block" /> Blocked by you</span>
        <span className="flex items-center gap-1.5"><span className="line-through">12</span> Booked</span>
      </div>
      {msg && <p className="mt-3 text-sm text-red-600">{msg}</p>}
    </div>
  );
}
