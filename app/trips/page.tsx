"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { nightDate, stayDates } from "@/lib/night";
import { getTrips, removeTrip } from "@/lib/local";
import { rupees } from "@/lib/listing";

type Booking = {
  status: "pending" | "confirmed" | "rejected" | "cancelled";
  guest_name: string;
  arrival_time: string;
  offer_date: string;
  price: number;
  property_name: string;
  town: string;
  address: string;
  owner_phone: string | null;
};

type TripRow = { id: string; b: Booking };

const BADGE: Record<string, { label: string; cls: string }> = {
  pending: { label: "Waiting", cls: "bg-amber-50 text-amber-700" },
  confirmed: { label: "Confirmed", cls: "bg-green-50 text-green-700" },
  rejected: { label: "Declined", cls: "bg-gray-100 text-muted" },
  cancelled: { label: "Cancelled", cls: "bg-gray-100 text-muted" },
};

export default function TripsPage() {
  const [rows, setRows] = useState<TripRow[] | null>(null);
  const [tonight, setTonight] = useState("");

  useEffect(() => {
    async function load() {
      setTonight(nightDate());
      const trips = getTrips();
      const results = await Promise.all(
        trips.map(async (t) => {
          const { data } = await supabase.rpc("get_booking", { p_id: t.id });
          const b = (data as Booking[] | null)?.[0];
          return b ? { id: t.id, b } : null;
        })
      );
      setRows(results.filter((r): r is TripRow => r !== null));
    }
    load();
  }, []);

  const upcoming = rows?.filter((r) => r.b.offer_date >= tonight) ?? [];
  const past = rows?.filter((r) => r.b.offer_date < tonight) ?? [];

  function Card({ r }: { r: TripRow }) {
    const badge = BADGE[r.b.status] ?? BADGE.pending;
    const stay = stayDates(r.b.offer_date);
    return (
      <div className="relative rounded-3xl border border-line shadow-[0_6px_20px_rgba(0,0,0,0.06)] p-5 hover:shadow-md transition">
        <Link href={`/booking/${r.id}`} className="absolute inset-0" aria-label={`Open booking at ${r.b.property_name}`} />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-semibold truncate">{r.b.property_name}</h3>
            <p className="text-sm text-muted">{r.b.town}</p>
          </div>
          <span className={`shrink-0 text-xs font-semibold rounded-full px-3 py-1 ${badge.cls}`}>{badge.label}</span>
        </div>
        <p className="mt-3 text-sm">
          Night of {stay.checkIn} · arriving {r.b.arrival_time}
        </p>
        <p className="text-sm text-muted">Pay at property: {rupees(r.b.price)}</p>
        <button
          onClick={() => {
            removeTrip(r.id);
            setRows((rs) => rs?.filter((x) => x.id !== r.id) ?? null);
          }}
          className="relative mt-3 text-xs text-muted underline hover:text-ink"
        >
          Remove from this list
        </button>
      </div>
    );
  }

  return (
    <main className="max-w-3xl mx-auto px-5 py-8 w-full">
      <h1 className="text-3xl font-bold tracking-tight">Trips</h1>

      {rows === null && <div className="mt-8 h-32 rounded-3xl bg-gray-100 animate-pulse" />}

      {rows !== null && rows.length === 0 && (
        <div className="mt-8 rounded-3xl border border-line p-10 text-center">
          <div className="text-4xl">🧳</div>
          <h2 className="mt-3 text-xl font-semibold">No trips booked… yet!</h2>
          <p className="mt-1 text-muted">When you request a room, it shows up here so you can follow it.</p>
          <Link
            href="/"
            className="inline-block mt-5 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition"
          >
            Find a room for tonight
          </Link>
        </div>
      )}

      {upcoming.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-semibold">Tonight</h2>
          <div className="mt-4 space-y-4">
            {upcoming.map((r) => (
              <Card key={r.id} r={r} />
            ))}
          </div>
        </section>
      )}

      {past.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Past trips</h2>
          <div className="mt-4 space-y-4">
            {past.map((r) => (
              <Card key={r.id} r={r} />
            ))}
          </div>
        </section>
      )}

      <p className="mt-10 text-xs text-muted">Trips booked on this device and browser are listed here.</p>
    </main>
  );
}
