"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { todayDate } from "@/lib/night";
import { fmtDay, isDay, nightsBetween } from "@/lib/dates";
import { addTrip } from "@/lib/local";
import { rupees, typeStyle } from "@/lib/listing";
import { fetchRatings, type Rating } from "@/lib/ratings";
import { BOOKING_FEE, checkout as payCheckout } from "@/lib/payments";
import { useDemoPay } from "@/components/DemoPay";

type Prop = {
  id: string;
  name: string;
  property_type: string;
  town: string;
  normal_price: number;
  max_guests: number;
  photos: string[];
};

const ARRIVAL_TIMES = [
  "Morning (before 12 PM)", "Afternoon (12–4 PM)", "Evening (4–8 PM)", "8:00 PM", "9:00 PM", "10:00 PM",
  "11:00 PM", "After midnight",
];

const field = "block px-4 py-2.5";
const fieldLabel = "block text-[10px] font-bold uppercase tracking-wide";

// "Request to book" checkout for planned stays
export default function StayRequestPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const checkin = params.get("checkin") ?? "";
  const checkout = params.get("checkout") ?? "";
  const valid = isDay(checkin) && isDay(checkout) && checkout > checkin;
  const nights = valid ? nightsBetween(checkin, checkout) : 0;

  const [p, setP] = useState<Prop | null | undefined>(undefined);
  const [rating, setRating] = useState<Rating | null>(null);
  const [guests, setGuests] = useState(Number(params.get("guests")) || 1);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [arrival, setArrival] = useState("Evening (4–8 PM)");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [past, setPast] = useState(false);
  const demo = useDemoPay();

  useEffect(() => {
    if (valid && checkin < todayDate()) setPast(true);
    supabase
      .from("properties")
      .select("id, name, property_type, town, normal_price, max_guests, photos")
      .eq("id", id)
      .eq("approved", true)
      .maybeSingle()
      .then(({ data }) => setP((data as Prop) ?? null));
    fetchRatings([id]).then((m) => setRating(m.get(id) ?? null));
  }, [id, valid, checkin]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setError("");
    try {
      const { id: rid } = await payCheckout(
        {
          action: "start_stay",
          property_id: id,
          check_in: checkin,
          check_out: checkout,
          guests,
          guest_name: name.trim(),
          guest_phone: phone.trim(),
          arrival_time: arrival,
        },
        demo.ask
      );
      addTrip(rid, "stay");
      router.push(`/reservation/${rid}?new=1`);
    } catch (err) {
      setSending(false);
      setError((err as Error).message);
    }
  }

  if (p === undefined) {
    return <main className="max-w-[1120px] mx-auto px-5 sm:px-10 py-10 w-full text-muted">Loading…</main>;
  }

  if (p === null || !valid || past) {
    return (
      <main className="max-w-xl mx-auto px-5 py-16 w-full text-center">
        <div className="text-4xl">📅</div>
        <h1 className="mt-3 text-2xl font-bold">{p === null ? "Place not found" : "Please choose your dates again"}</h1>
        <Link href={p ? `/stay/${p.id}` : "/"} className="inline-block mt-6 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition">
          {p ? "Back to the place" : "Find a place"}
        </Link>
      </main>
    );
  }

  const s = typeStyle(p.property_type);
  const total = p.normal_price * nights;

  return (
    <main className="max-w-[1120px] mx-auto px-5 sm:px-10 py-8 w-full">
      <div className="flex items-center gap-3">
        <button onClick={() => router.back()} aria-label="Back" className="w-10 h-10 rounded-full hover:bg-gray-100 grid place-items-center text-xl">
          ‹
        </button>
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight">Request to book</h1>
      </div>

      <div className="mt-8 grid md:grid-cols-[1fr_420px] gap-12 lg:gap-20 items-start">
        <form onSubmit={send} className="order-2 md:order-1">
          <section className="pb-8 border-b border-line">
            <h2 className="text-[22px] font-semibold">Your trip</h2>
            <div className="mt-5 flex justify-between gap-4">
              <div>
                <p className="font-semibold">Dates</p>
                <p className="text-muted">
                  {fmtDay(checkin, true)} → {fmtDay(checkout, true)} · {nights} night{nights > 1 ? "s" : ""}
                </p>
              </div>
              <Link href={`/stay/${p.id}?checkin=${checkin}&checkout=${checkout}&guests=${guests}`} className="font-semibold underline">
                Edit
              </Link>
            </div>
            <div className="mt-5 flex justify-between items-center gap-4">
              <div>
                <p className="font-semibold">Guests</p>
                <p className="text-muted">{guests} guest{guests > 1 ? "s" : ""}</p>
              </div>
              <select value={guests} onChange={(e) => setGuests(Number(e.target.value))} aria-label="Guests" className="rounded-lg border border-gray-300 px-3 py-2 font-semibold bg-white">
                {Array.from({ length: Math.max(1, p.max_guests) }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </section>

          <section className="py-8 border-b border-line">
            <h2 className="text-[22px] font-semibold">Your details</h2>
            <p className="mt-1 text-sm text-muted">The owner uses these to call and confirm your stay.</p>
            <div className="mt-5 rounded-xl border border-gray-400 overflow-hidden">
              <label className={`${field} border-b border-gray-400`}>
                <span className={fieldLabel}>Full name</span>
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="As on your ID" className="w-full outline-none py-1" />
              </label>
              <label className={`${field} border-b border-gray-400`}>
                <span className={fieldLabel}>Phone number</span>
                <input required type="tel" pattern="[0-9 +]{10,15}" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile number" className="w-full outline-none py-1" />
              </label>
              <label className={field}>
                <span className={fieldLabel}>Arriving on {fmtDay(checkin)} around</span>
                <select value={arrival} onChange={(e) => setArrival(e.target.value)} className="w-full outline-none py-1 bg-transparent -ml-1">
                  {ARRIVAL_TIMES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          <section className="py-8 border-b border-line">
            <h2 className="text-[22px] font-semibold">Payment</h2>
            <div className="mt-4 rounded-xl bg-clay-light p-4 flex gap-3">
              <span className="text-2xl">🔒</span>
              <p className="text-sm">
                <span className="font-semibold">Pay {rupees(total + BOOKING_FEE)} securely online</span> with UPI, card or netbanking.
                If the owner declines or doesn&apos;t answer before your check-in day, you get a full refund automatically.
              </p>
            </div>
            <div className="mt-3 text-sm">
              <p className="font-semibold">Cancellation</p>
              <p className="text-muted">
                Cancel before the owner confirms: full {rupees(total + BOOKING_FEE)} back. After they confirm: {rupees(total)} back
                (the {rupees(BOOKING_FEE)} booking fee is kept).
              </p>
            </div>
          </section>

          <section className="py-8">
            <h2 className="text-[22px] font-semibold">Ground rules</h2>
            <ul className="mt-3 list-disc pl-5 text-ink/85 space-y-1.5 text-[15px]">
              <li>Your request is confirmed only when the owner accepts it. If they decline, you get your money back in full.</li>
              <li>Carry a valid photo ID for check-in. Checkout is by 11 AM.</li>
              <li>If your plans change, cancel from your booking page as early as you can.</li>
            </ul>
            {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
            <button disabled={sending} className="mt-6 w-full sm:w-auto sm:px-12 bg-clay hover:bg-clay-dark disabled:opacity-60 text-white font-semibold text-lg rounded-xl py-3.5 transition">
              {sending ? "Opening payment…" : `Pay ${rupees(total + BOOKING_FEE)} & request`}
            </button>
            <p className="mt-3 text-xs text-muted">
              By paying, you agree to the <Link href="/terms" className="underline">Terms</Link>, including the refund rules.
            </p>
          </section>
        </form>

        <aside className="order-1 md:order-2 md:sticky md:top-[112px] rounded-3xl border border-line p-6 shadow-[0_6px_20px_rgba(0,0,0,0.08)]">
          <div className="flex gap-4 pb-6 border-b border-line">
            {p.photos?.[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.photos[0]} alt="" className="w-28 h-24 rounded-xl object-cover" />
            ) : (
              <div className="w-28 h-24 rounded-xl grid place-items-center text-3xl" style={{ backgroundImage: `linear-gradient(135deg, ${s.from}, ${s.to})` }}>
                {s.emoji}
              </div>
            )}
            <div className="min-w-0">
              <p className="font-semibold truncate">{p.name}</p>
              <p className="text-sm text-muted">
                {s.label} in {p.town}
              </p>
              <p className="mt-1 text-sm">{rating && rating.count > 0 ? `★ ${rating.avg.toFixed(2)} (${rating.count})` : "★ New"}</p>
            </div>
          </div>
          <h3 className="pt-6 pb-4 text-[22px] font-semibold">Price details</h3>
          <div className="space-y-3 text-[15px]">
            <div className="flex justify-between">
              <span className="underline decoration-dotted">
                {rupees(p.normal_price)} × {nights} night{nights > 1 ? "s" : ""}
              </span>
              <span>{rupees(total)}</span>
            </div>
            <div className="flex justify-between">
              <span className="underline decoration-dotted">Booking fee</span>
              <span>{rupees(BOOKING_FEE)}</span>
            </div>
            <div className="flex justify-between border-t border-line pt-4 font-semibold">
              <span>Total · pay online</span>
              <span>{rupees(total + BOOKING_FEE)}</span>
            </div>
          </div>
        </aside>
      </div>
      {demo.modal}
    </main>
  );
}
