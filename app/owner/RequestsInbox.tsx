"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { nightDate, todayDate } from "@/lib/night";
import { fmtDay, fmtRange } from "@/lib/dates";
import { rupees } from "@/lib/listing";

type Item = {
  kind: "tonight" | "stay";
  id: string;
  propertyId: string;
  place: string;
  town: string;
  guest: string;
  guests: number;
  when: string;
  price: number;
  created: string;
};

type BookingRow = {
  id: string;
  guest_name: string;
  guests: number | null;
  arrival_time: string;
  created_at: string;
  tonight_offers: { offer_date: string; price: number; properties: { id: string; name: string; town: string } };
};
type ResRow = {
  id: string;
  guest_name: string;
  guests: number;
  check_in: string;
  check_out: string;
  total_price: number;
  created_at: string;
  properties: { id: string; name: string; town: string };
};

// One list of every waiting request across all of an owner's places
export default function RequestsInbox({ ownerId, onOpen }: { ownerId: string; onOpen: (propertyId: string) => void }) {
  const [items, setItems] = useState<Item[] | null>(null);

  const load = useCallback(async () => {
    const [b, r] = await Promise.all([
      supabase
        .from("bookings")
        .select(
          "id, guest_name, guests, arrival_time, created_at, tonight_offers!inner(offer_date, price, properties!inner(id, name, town, owner_id))"
        )
        .eq("status", "pending")
        .eq("tonight_offers.properties.owner_id", ownerId)
        .gte("tonight_offers.offer_date", nightDate())
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("reservations")
        .select("id, guest_name, guests, check_in, check_out, total_price, created_at, properties!inner(id, name, town, owner_id)")
        .eq("status", "pending")
        .eq("properties.owner_id", ownerId)
        .gte("check_in", todayDate())
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    const list: Item[] = [
      ...((b.data ?? []) as unknown as BookingRow[]).map((x) => ({
        kind: "tonight" as const,
        id: x.id,
        propertyId: x.tonight_offers.properties.id,
        place: x.tonight_offers.properties.name,
        town: x.tonight_offers.properties.town,
        guest: x.guest_name,
        guests: x.guests ?? 1,
        when: `Night of ${fmtDay(x.tonight_offers.offer_date)} · arriving ${x.arrival_time}`,
        price: x.tonight_offers.price,
        created: x.created_at,
      })),
      ...((r.data ?? []) as unknown as ResRow[]).map((x) => ({
        kind: "stay" as const,
        id: x.id,
        propertyId: x.properties.id,
        place: x.properties.name,
        town: x.properties.town,
        guest: x.guest_name,
        guests: x.guests,
        when: fmtRange(x.check_in, x.check_out),
        price: x.total_price,
        created: x.created_at,
      })),
    ].sort((a, b) => (a.kind === b.kind ? b.created.localeCompare(a.created) : a.kind === "tonight" ? -1 : 1));
    setItems(list);
  }, [ownerId]);

  // Check every 30 seconds, like the per-place lists
  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  // Show the count in the browser tab so owners notice from another tab
  useEffect(() => {
    if (items === null) return;
    const base = "Host dashboard · FillMyRoom";
    document.title = items.length ? `(${items.length}) ${base}` : base;
  }, [items]);

  if (items === null) return null;
  if (items.length === 0) {
    return (
      <p className="mt-6 rounded-2xl bg-[#F7F7F7] px-4 py-3 text-sm text-muted">
        ✓ No requests waiting right now. New ones show up here from all your places.
      </p>
    );
  }

  return (
    <section className="mt-6 rounded-3xl border-2 border-amber-300 bg-amber-50/60 p-4 sm:p-5">
      <h2 className="font-semibold">
        {items.length} request{items.length > 1 ? "s" : ""} waiting for you
      </h2>
      <p className="text-sm text-muted">Guests are waiting, so try to reply quickly, especially for tonight.</p>
      <ul className="mt-3 space-y-2">
        {items.map((it) => (
          <li key={it.kind + it.id} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm">
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                it.kind === "tonight" ? "bg-clay text-white" : "bg-gray-100 text-ink"
              }`}
            >
              {it.kind === "tonight" ? "🌙 Tonight" : "📅 Stay"}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium truncate">
                {it.guest} · {it.guests} guest{it.guests > 1 ? "s" : ""}
              </span>
              <span className="block text-sm text-muted truncate">
                {it.place}, {it.town} · {it.when} · {rupees(it.price)}
              </span>
            </span>
            <button
              onClick={() => onOpen(it.propertyId)}
              className="shrink-0 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
            >
              Reply
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
