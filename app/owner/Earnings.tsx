"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { rupees } from "@/lib/listing";

type Row = { room_amount: number; status: string; paid_at: string | null; mode: string; target: string };

// Owner: money earned from paid, confirmed bookings at this place (hosts keep 100% of the room price)
export default function Earnings({ propertyId }: { propertyId: string }) {
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([
      supabase
        .from("payments")
        .select("room_amount, status, paid_at, mode, bookings!inner(status, tonight_offers!inner(property_id))")
        .eq("bookings.tonight_offers.property_id", propertyId),
      supabase
        .from("payments")
        .select("room_amount, status, paid_at, mode, reservations!inner(status, property_id)")
        .eq("reservations.property_id", propertyId),
    ]).then(([b, r]) => {
      if (!alive) return;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const one = (x: any, key: "bookings" | "reservations"): Row => ({
        room_amount: x.room_amount,
        status: x.status,
        paid_at: x.paid_at,
        mode: x.mode,
        target: x[key]?.status ?? "",
      });
      setRows([...(b.data ?? []).map((x) => one(x, "bookings")), ...(r.data ?? []).map((x) => one(x, "reservations"))]);
    });
    return () => {
      alive = false;
    };
  }, [propertyId]);

  if (rows === null) return null;

  const earned = rows.filter((x) => x.status === "paid" && x.target === "confirmed");
  const waiting = rows.filter((x) => x.status === "paid" && x.target === "pending");
  const month = new Date().toISOString().slice(0, 7);
  const thisMonth = earned.filter((x) => (x.paid_at ?? "").startsWith(month));
  const sum = (list: Row[]) => list.reduce((n, x) => n + x.room_amount, 0);
  const demo = rows.some((x) => x.mode === "demo");

  return (
    <section className="rounded-3xl border border-line p-5">
      <h3 className="text-lg font-semibold">Earnings</h3>
      <p className="mt-1 text-sm text-muted">Guests pay online. You keep 100% of the room price; guests pay a small booking fee to FillMyRoom.</p>
      <div className="mt-4 grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-[#F7F7F7] p-4">
          <p className="text-xs text-muted">This month</p>
          <p className="mt-1 text-xl font-semibold">{rupees(sum(thisMonth))}</p>
        </div>
        <div className="rounded-2xl bg-[#F7F7F7] p-4">
          <p className="text-xs text-muted">All time</p>
          <p className="mt-1 text-xl font-semibold">{rupees(sum(earned))}</p>
          <p className="text-xs text-muted">{earned.length} booking{earned.length === 1 ? "" : "s"}</p>
        </div>
        <div className="rounded-2xl bg-amber-50 p-4">
          <p className="text-xs text-muted">Waiting for you</p>
          <p className="mt-1 text-xl font-semibold">{rupees(sum(waiting))}</p>
          <p className="text-xs text-muted">Accept to earn it</p>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted">
        {demo
          ? "Payments are in demo mode: amounts are shown, but no real money moves yet."
          : "Payouts go to your bank account after each stay."}
      </p>
    </section>
  );
}
