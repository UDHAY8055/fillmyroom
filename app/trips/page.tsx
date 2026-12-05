"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { nightDate, stayDates, todayDate } from "@/lib/night";
import { fmtDay } from "@/lib/dates";
import { getTrips, removeTrip } from "@/lib/local";
import { rupees } from "@/lib/listing";

type Row = {
  id: string;
  href: string;
  status: string;
  name: string;
  town: string;
  photo: string | null;
  dates: string;
  lastNight: string; // to split upcoming / past
  price: number;
  kind: "tonight" | "stay";
};

const BADGE: Record<string, { label: string; cls: string }> = {
  pending: { label: "Waiting", cls: "bg-amber-50 text-amber-700" },
  confirmed: { label: "Confirmed", cls: "bg-green-50 text-green-700" },
  rejected: { label: "Declined", cls: "bg-gray-100 text-muted" },
  cancelled: { label: "Cancelled", cls: "bg-gray-100 text-muted" },
};

export default function TripsPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [today, setToday] = useState("");

  useEffect(() => {
    const night = nightDate();
    setToday(todayDate() < night ? todayDate() : night);
    async function load() {
      const trips = getTrips();
      const results = await Promise.all(
        trips.map(async (t): Promise<Row | null> => {
          if (t.kind === "stay") {
            const { data } = await supabase.rpc("get_reservation", { p_id: t.id });
            const r = (data as Array<Record<string, unknown>> | null)?.[0];
            if (!r) return null;
            return {
              id: t.id,
              href: `/reservation/${t.id}`,
              status: String(r.status),
              name: String(r.property_name),
              town: String(r.town),
              photo: (r.photo as string) ?? null,
              dates: `${fmtDay(String(r.check_in))} – ${fmtDay(String(r.check_out))}`,
              lastNight: String(r.check_out),
              price: Number(r.total_price),
              kind: "stay",
            };
          }
          const { data } = await supabase.rpc("get_booking", { p_id: t.id });
          const b = (data as Array<Record<string, unknown>> | null)?.[0];
          if (!b) return null;
          const st = stayDates(String(b.offer_date));
          return {
            id: t.id,
            href: `/booking/${t.id}`,
            status: String(b.status),
            name: String(b.property_name),
            town: String(b.town),
            photo: (b.photo as string) ?? null,
            dates: `Night of ${st.checkIn} · arriving ${b.arrival_time}`,
            lastNight: String(b.offer_date),
            price: Number(b.price),
            kind: "tonight",
          };
        })
      );
      setRows(results.filter((r): r is Row => r !== null));
    }
    load();
  }, []);

  const upcoming = rows?.filter((r) => (r.kind === "stay" ? r.lastNight > today : r.lastNight >= today)) ?? [];
  const past = rows?.filter((r) => !upcoming.includes(r)) ?? [];

  function Card({ r }: { r: Row }) {
    const badge = BADGE[r.status] ?? BADGE.pending;
    return (
      <div className="relative flex gap-4 rounded-3xl border border-line p-4 shadow-[0_4px_16px_rgba(0,0,0,0.05)] hover:shadow-md transition">
        <Link href={r.href} className="absolute inset-0" aria-label={`Open booking at ${r.name}`} />
        {r.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.photo} alt="" className="w-24 h-24 rounded-2xl object-cover shrink-0" />
        ) : (
          <div className="w-24 h-24 rounded-2xl bg-clay-light grid place-items-center text-3xl shrink-0">🏡</div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold truncate">{r.name}</h3>
            <span className={`shrink-0 text-xs font-semibold rounded-full px-3 py-1 ${badge.cls}`}>{badge.label}</span>
          </div>
          <p className="text-sm text-muted">
            {r.town} · {r.kind === "tonight" ? "🌙 Tonight deal" : "📅 Planned stay"}
          </p>
          <p className="mt-1 text-sm">{r.dates}</p>
          <p className="text-sm text-muted">Pay at property: {rupees(r.price)}</p>
          <button
            onClick={() => {
              removeTrip(r.id);
              setRows((rs) => rs?.filter((x) => x.id !== r.id) ?? null);
            }}
            className="relative mt-1 text-xs text-muted underline hover:text-ink"
          >
            Remove from this list
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="max-w-3xl mx-auto px-5 py-8 w-full">
      <h1 className="text-[32px] font-semibold tracking-tight">Trips</h1>

      {rows === null && <div className="mt-8 h-32 rounded-3xl bg-gray-100 animate-pulse" />}

      {rows !== null && rows.length === 0 && (
        <div className="mt-8 rounded-3xl border border-line p-10">
          <div className="text-4xl">🧳</div>
          <h2 className="mt-3 text-xl font-semibold">No trips booked… yet!</h2>
          <p className="mt-1 text-muted">Time to dust off your bags and start planning your next adventure.</p>
          <Link href="/" className="inline-block mt-5 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition">
            Start searching
          </Link>
        </div>
      )}

      {upcoming.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-semibold">Upcoming</h2>
          <div className="mt-4 space-y-4">
            {upcoming.map((r) => (
              <Card key={r.id} r={r} />
            ))}
          </div>
        </section>
      )}

      {past.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Where you&apos;ve been</h2>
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
