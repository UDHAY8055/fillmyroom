"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { todayDate } from "@/lib/night";
import { addDays, fmtDay, isDay, nightsBetween, nightsList } from "@/lib/dates";
import { rupees } from "@/lib/listing";
import Calendar from "@/components/Calendar";
import { BOOKING_FEE } from "@/lib/payments";

const field = "block px-4 py-2.5 text-left";
const fieldLabel = "block text-[10px] font-bold uppercase tracking-wide";

// Airbnb-style booking box for planned stays (usual price, owner confirms)
export default function StayBooking({
  propertyId,
  nightlyPrice,
  maxGuests,
  initial,
  tonightDeal,
}: {
  propertyId: string;
  nightlyPrice: number;
  maxGuests: number;
  initial?: { checkin?: string | null; checkout?: string | null; guests?: number };
  tonightDeal?: { offerId: string; price: number; latestCheckin: string } | null;
}) {
  const router = useRouter();
  const [today, setToday] = useState("");
  const [start, setStart] = useState<string | null>(isDay(initial?.checkin) ? initial!.checkin! : null);
  const [end, setEnd] = useState<string | null>(isDay(initial?.checkout) ? initial!.checkout! : null);
  const [guests, setGuests] = useState(Math.min(Math.max(1, initial?.guests ?? 1), Math.max(1, maxGuests)));

  // Keep ?guests= in step with the guest picker (header search, back links and refresh use it)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const now = Number(q.get("guests")) || 1;
    if (now === guests) return;
    if (guests > 1) q.set("guests", String(guests));
    else q.delete("guests");
    const qs = q.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  }, [guests]);
  const [unavailable, setUnavailable] = useState<Set<string>>(new Set());
  const [calOpen, setCalOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = todayDate();
    setToday(t);
    supabase
      .rpc("unavailable_nights", { p_property: propertyId, p_from: t, p_to: addDays(t, 366) })
      .then(({ data }) => setUnavailable(new Set(((data ?? []) as string[]).map(String))));
  }, [propertyId]);

  useEffect(() => {
    function close(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setCalOpen(false);
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const nights = start && end ? nightsBetween(start, end) : 0;
  const clash = start && end ? nightsList(start, end).some((n) => unavailable.has(n)) : false;
  const tooEarly = !!(today && start && start < today);
  const ready = nights > 0 && !clash && !tooEarly;

  function request() {
    if (!ready) {
      setCalOpen(true);
      return;
    }
    router.push(`/stay/${propertyId}/request?checkin=${start}&checkout=${end}&guests=${guests}`);
  }

  return (
    <div className="space-y-4">
      {tonightDeal && (
        <Link
          href={`/book/${tonightDeal.offerId}`}
          className="block rounded-3xl bg-clay text-white p-5 hover:bg-clay-dark transition"
        >
          <p className="text-xs font-bold uppercase tracking-wide text-white/80">🌙 Tonight&apos;s deal</p>
          <p className="mt-1">
            <span className="line-through text-white/70">{rupees(nightlyPrice)}</span>{" "}
            <span className="text-xl font-semibold">{rupees(tonightDeal.price)}</span> for tonight
          </p>
          <p className="text-sm text-white/85">Check in until {tonightDeal.latestCheckin} · Book tonight →</p>
        </Link>
      )}

      <div ref={boxRef} className="relative rounded-3xl border border-line p-6 shadow-[0_6px_20px_rgba(0,0,0,0.12)]">
        <p className="flex items-baseline gap-1.5">
          {nights > 0 ? (
            <>
              <span className="text-[22px] font-semibold underline">{rupees(nightlyPrice * nights)}</span>
              <span>for {nights} night{nights > 1 ? "s" : ""}</span>
            </>
          ) : (
            <>
              <span className="text-[22px] font-semibold">{rupees(nightlyPrice)}</span>
              <span>night</span>
            </>
          )}
        </p>

        <div className="mt-5 rounded-xl border border-gray-400">
          <button type="button" onClick={() => setCalOpen(!calOpen)} className="grid grid-cols-2 w-full border-b border-gray-400">
            <span className={`${field} border-r border-gray-400`}>
              <span className={fieldLabel}>Check-in</span>
              <span className={`text-sm ${start ? "" : "text-muted"}`}>{start ? fmtDay(start) : "Add date"}</span>
            </span>
            <span className={field}>
              <span className={fieldLabel}>Checkout</span>
              <span className={`text-sm ${end ? "" : "text-muted"}`}>{end ? fmtDay(end) : "Add date"}</span>
            </span>
          </button>
          <label className={field}>
            <span className={fieldLabel}>Guests</span>
            <select value={guests} onChange={(e) => setGuests(Number(e.target.value))} className="w-full text-sm outline-none bg-transparent -ml-1">
              {Array.from({ length: Math.max(1, maxGuests) }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n} guest{n > 1 ? "s" : ""}
                </option>
              ))}
            </select>
          </label>
        </div>

        {calOpen && today && (
          <div className="absolute z-30 right-0 top-24 w-[min(720px,92vw)] bg-white rounded-3xl shadow-[0_8px_28px_rgba(0,0,0,0.2)] p-6">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <p className="text-[22px] font-semibold">
                  {nights > 0 ? `${nights} night${nights > 1 ? "s" : ""}` : start ? "Select checkout date" : "Select check-in date"}
                </p>
                <p className="text-sm text-muted">
                  {start && end ? `${fmtDay(start, true)} – ${fmtDay(end, true)}` : "Crossed-out dates are already booked"}
                </p>
              </div>
            </div>
            <div className="hidden md:block">
              <Calendar today={today} months={2} start={start} end={end} unavailable={unavailable} onRange={(a, b) => { setStart(a); setEnd(b); }} />
            </div>
            <div className="md:hidden">
              <Calendar today={today} months={1} start={start} end={end} unavailable={unavailable} onRange={(a, b) => { setStart(a); setEnd(b); }} />
            </div>
            <div className="mt-5 flex justify-end gap-4">
              <button type="button" onClick={() => { setStart(null); setEnd(null); }} className="text-sm font-semibold underline">
                Clear dates
              </button>
              <button type="button" onClick={() => setCalOpen(false)} className="rounded-xl bg-ink text-white px-5 py-2.5 text-sm font-semibold">
                Close
              </button>
            </div>
          </div>
        )}

        <button
          onClick={request}
          className="mt-4 w-full bg-clay hover:bg-clay-dark text-white font-semibold text-lg rounded-xl py-3.5 transition"
        >
          {ready ? "Request to book" : "Check availability"}
        </button>
        <p className="mt-3 text-center text-sm text-muted">You won&apos;t be charged yet</p>

        {clash && <p className="mt-3 text-sm text-red-600">Some of these nights are already booked. Pick other dates.</p>}

        {nights > 0 && !clash && (
          <div className="mt-5 space-y-3 text-[15px]">
            <div className="flex justify-between">
              <span className="underline decoration-dotted">
                {rupees(nightlyPrice)} × {nights} night{nights > 1 ? "s" : ""}
              </span>
              <span>{rupees(nightlyPrice * nights)}</span>
            </div>
            <div className="flex justify-between">
              <span className="underline decoration-dotted">Booking fee</span>
              <span>{rupees(BOOKING_FEE)}</span>
            </div>
            <div className="flex justify-between border-t border-line pt-4 font-semibold">
              <span>Total · pay online</span>
              <span>{rupees(nightlyPrice * nights + BOOKING_FEE)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
