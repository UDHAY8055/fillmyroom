"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { checkinPassed, nightDate, stayDates } from "@/lib/night";
import { addTrip } from "@/lib/local";
import { discount, rupees, typeStyle } from "@/lib/listing";
import { PROPERTY_FIELDS, type FullProperty } from "@/lib/property";
import { fetchRatings, type Rating } from "@/lib/ratings";
import ListingView from "@/components/ListingView";
import { BOOKING_FEE, checkout } from "@/lib/payments";
import { useDemoPay } from "@/components/DemoPay";

type Offer = {
  id: string;
  price: number;
  rooms_left: number;
  latest_checkin: string;
  offer_date: string;
  properties: FullProperty;
};

const ARRIVAL_TIMES = [
  "Before 9:00 PM", "9:00 PM", "10:00 PM", "11:00 PM", "12:00 AM",
  "1:00 AM", "2:00 AM", "3:00 AM", "4:00 AM", "5:00 AM",
];

const field = "block px-4 py-2.5";
const fieldLabel = "block text-[10px] font-bold uppercase tracking-wide";

export default function BookPage() {
  const router = useRouter();
  const { offerId } = useParams<{ offerId: string }>();
  const [offer, setOffer] = useState<Offer | null | undefined>(undefined);
  const [step, setStep] = useState<"listing" | "confirm">("listing");
  const [guests, setGuests] = useState(1);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [arrival, setArrival] = useState("11:00 PM");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [rating, setRating] = useState<Rating | null>(null);
  const demo = useDemoPay();

  // Keep ?guests= in step with the guest picker (header search, back links and refresh use it)
  useEffect(() => {
    if (!offer) return; // wait until the guest count from the link has been applied
    const q = new URLSearchParams(window.location.search);
    const now = Number(q.get("guests")) || 1;
    if (now === guests) return;
    if (guests > 1) q.set("guests", String(guests));
    else q.delete("guests");
    const qs = q.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  }, [guests, offer]);

  useEffect(() => {
    supabase
      .from("tonight_offers")
      .select(`id, price, rooms_left, latest_checkin, offer_date, properties(${PROPERTY_FIELDS})`)
      .eq("id", offerId)
      .maybeSingle()
      .then(({ data }) => {
        const o = (data as unknown as Offer) ?? null;
        setOffer(o);
        // Keep the guest count chosen in the search (within this place's limit)
        const wanted = Number(new URLSearchParams(window.location.search).get("guests"));
        if (o && wanted > 1) setGuests(Math.min(wanted, Math.max(1, o.properties.max_guests)));
        if (o) fetchRatings([o.properties.id]).then((m) => setRating(m.get(o.properties.id) ?? null));
      });
  }, [offerId]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  async function sendRequest(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setError("");
    try {
      const { id } = await checkout(
        {
          action: "start_booking",
          offer_id: offerId,
          guest_name: name.trim(),
          guest_phone: phone.trim(),
          arrival_time: arrival,
          guests,
        },
        demo.ask
      );
      addTrip(id);
      router.push(`/booking/${id}?new=1`);
    } catch (err) {
      setSending(false);
      setError((err as Error).message);
    }
  }

  if (offer === undefined) {
    return (
      <main className="max-w-[1120px] mx-auto px-5 sm:px-10 py-8 w-full animate-pulse">
        <div className="h-8 w-72 rounded bg-gray-100" />
        <div className="mt-6 aspect-[16/7] rounded-3xl bg-gray-100" />
      </main>
    );
  }

  const lateClosed = !!offer && checkinPassed(offer.latest_checkin, offer.offer_date);
  if (offer === null || offer.rooms_left < 1 || offer.offer_date !== nightDate() || lateClosed) {
    return (
      <main className="max-w-xl mx-auto px-5 py-16 w-full text-center">
        <div className="text-4xl">😕</div>
        <h1 className="mt-3 text-2xl font-bold">
          {lateClosed ? "Check-in has closed for tonight" : "This room is no longer available"}
        </h1>
        <p className="mt-1 text-muted">
          {lateClosed
            ? `This host only takes guests until ${offer!.latest_checkin}. Try a place with a later check-in.`
            : "Someone booked it first, the owner removed it, or that night is over."}
        </p>
        {offer && (
          <Link href={`/stay/${offer.properties.id}`} className="mt-4 inline-block font-semibold underline">
            See the place
          </Link>
        )}
        <div>
          <Link href="/" className="inline-block mt-6 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition">
            Find another room
          </Link>
        </div>
      </main>
    );
  }

  const p = offer.properties;
  const s = typeStyle(p.property_type);
  const off = discount(offer.price, p.normal_price);
  const stay = stayDates(offer.offer_date);
  const saved = p.normal_price - offer.price;
  const guestOptions = Array.from({ length: Math.max(1, p.max_guests) }, (_, i) => i + 1);

  const priceLines = (
    <div className="space-y-3 text-[15px]">
      <div className="flex justify-between">
        <span className="underline decoration-dotted">Usual price, 1 night</span>
        <span>{rupees(p.normal_price)}</span>
      </div>
      {saved > 0 && (
        <div className="flex justify-between text-green-700">
          <span>Tonight discount ({off}%)</span>
          <span>−{rupees(saved)}</span>
        </div>
      )}
      <div className="flex justify-between">
        <span className="underline decoration-dotted" title="Helps us keep FillMyRoom running. Refunded if the host declines or you cancel before they confirm; kept if you cancel after.">
          Booking fee
        </span>
        <span>{rupees(BOOKING_FEE)}</span>
      </div>
      <div className="flex justify-between border-t border-line pt-4 font-semibold">
        <span>Total · pay online</span>
        <span>{rupees(offer.price + BOOKING_FEE)}</span>
      </div>
    </div>
  );

  // ---------- Step 2: confirm (like Airbnb's "Request to book") ----------
  if (step === "confirm") {
    return (
      <main className="max-w-[1120px] mx-auto px-5 sm:px-10 py-8 w-full">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setStep("listing")}
            aria-label="Back"
            className="w-10 h-10 rounded-full hover:bg-gray-100 grid place-items-center text-xl"
          >
            ‹
          </button>
          <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight">Confirm and pay</h1>
        </div>

        <div className="mt-8 grid md:grid-cols-[1fr_420px] gap-12 lg:gap-20 items-start">
          <form onSubmit={sendRequest} className="order-2 md:order-1">
            <section className="pb-8 border-b border-line">
              <h2 className="text-[22px] font-semibold">Your trip</h2>
              <div className="mt-5 flex justify-between gap-4">
                <div>
                  <p className="font-semibold">Dates</p>
                  <p className="text-muted">
                    Tonight, {stay.checkIn} → {stay.checkOut} (checkout 11 AM)
                  </p>
                </div>
              </div>
              <div className="mt-5 flex justify-between items-center gap-4">
                <div>
                  <p className="font-semibold">Guests</p>
                  <p className="text-muted">
                    {guests} guest{guests > 1 ? "s" : ""}
                  </p>
                </div>
                <select
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="rounded-lg border border-gray-300 px-3 py-2 font-semibold underline bg-white"
                  aria-label="Guests"
                >
                  {guestOptions.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            <section className="py-8 border-b border-line">
              <h2 className="text-[22px] font-semibold">Your details</h2>
              <p className="mt-1 text-sm text-muted">The owner uses these to call and confirm your room.</p>
              <div className="mt-5 rounded-xl border border-gray-400 overflow-hidden">
                <label className={`${field} border-b border-gray-400`}>
                  <span className={fieldLabel}>Full name</span>
                  <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="As on your ID" className="w-full outline-none py-1" />
                </label>
                <label className={`${field} border-b border-gray-400`}>
                  <span className={fieldLabel}>Phone number</span>
                  <input
                    required
                    type="tel"
                    pattern="[0-9 +]{10,15}"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full outline-none py-1"
                  />
                </label>
                <label className={field}>
                  <span className={fieldLabel}>Arriving around</span>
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
                  <span className="font-semibold">Pay {rupees(offer.price + BOOKING_FEE)} securely online</span> with UPI, card or
                  netbanking. If the host can&apos;t confirm your room, you get a full refund automatically.
                </p>
              </div>
              <div className="mt-3 text-sm">
                <p className="font-semibold">Cancellation</p>
                <p className="text-muted">
                  Cancel before the host confirms: full {rupees(offer.price + BOOKING_FEE)} back. After they confirm:{" "}
                  {rupees(offer.price)} back (the {rupees(BOOKING_FEE)} booking fee is kept).
                </p>
              </div>
            </section>

            <section className="py-8">
              <h2 className="text-[22px] font-semibold">Ground rules</h2>
              <ul className="mt-3 list-disc pl-5 text-ink/85 space-y-1.5 text-[15px]">
                <li>Follow the house rules and treat the place like your own home.</li>
                <li>Carry a valid photo ID for check-in.</li>
                <li>If your plans change, cancel from your booking page right away.</li>
              </ul>
              {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
              <button
                disabled={sending}
                className="mt-6 w-full sm:w-auto sm:px-12 bg-clay hover:bg-clay-dark disabled:opacity-60 text-white font-semibold text-lg rounded-xl py-3.5 transition"
              >
                {sending ? "Opening payment…" : `Pay ${rupees(offer.price + BOOKING_FEE)} & book`}
              </button>
              <p className="mt-3 text-xs text-muted">
                By paying, you agree to the <Link href="/terms" className="underline">Terms</Link>. The owner will call you to confirm.
              </p>
            </section>
          </form>

          {/* Summary card */}
          <aside className="order-1 md:order-2 md:sticky md:top-[112px] rounded-3xl border border-line p-6 shadow-[0_6px_20px_rgba(0,0,0,0.08)]">
            <div className="flex gap-4 pb-6 border-b border-line">
              {p.photos?.[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.photos[0]} alt="" className="w-28 h-24 rounded-xl object-cover" />
              ) : (
                <div
                  className="w-28 h-24 rounded-xl grid place-items-center text-3xl"
                  style={{ backgroundImage: `linear-gradient(135deg, ${s.from}, ${s.to})` }}
                >
                  {s.emoji}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-semibold truncate">{p.name}</p>
                <p className="text-sm text-muted">
                  {s.label} in {p.town}
                </p>
                <p className="mt-1 text-sm">
                  {rating && rating.count > 0 ? `★ ${rating.avg.toFixed(2)} (${rating.count})` : "★ New"}
                </p>
              </div>
            </div>
            <h3 className="pt-6 pb-4 text-[22px] font-semibold">Price details</h3>
            {priceLines}
          </aside>
        </div>
        {demo.modal}
      </main>
    );
  }

  // ---------- Step 1: the listing with a booking box ----------
  const bookingBox = (
    <div className="rounded-3xl border border-line p-6 shadow-[0_6px_20px_rgba(0,0,0,0.12)]">
      <p className="flex items-baseline gap-2">
        <span className="text-muted line-through">{rupees(p.normal_price)}</span>
        <span className="text-[22px] font-semibold">{rupees(offer.price)}</span>
        <span>tonight</span>
      </p>
      <div className="mt-5 rounded-xl border border-gray-400">
        <div className="grid grid-cols-2 border-b border-gray-400">
          <div className={`${field} border-r border-gray-400`}>
            <span className={fieldLabel}>Check-in</span>
            <span className="text-sm">Tonight, {stay.checkIn}</span>
          </div>
          <div className={field}>
            <span className={fieldLabel}>Checkout</span>
            <span className="text-sm">{stay.checkOut}, 11 AM</span>
          </div>
        </div>
        <label className={field}>
          <span className={fieldLabel}>Guests</span>
          <select value={guests} onChange={(e) => setGuests(Number(e.target.value))} className="w-full text-sm outline-none bg-transparent -ml-1">
            {guestOptions.map((n) => (
              <option key={n} value={n}>
                {n} guest{n > 1 ? "s" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button
        onClick={() => setStep("confirm")}
        className="mt-4 w-full bg-clay hover:bg-clay-dark text-white font-semibold text-lg rounded-xl py-3.5 transition"
      >
        Reserve
      </button>
      <p className="mt-3 text-center text-sm text-muted">You&apos;ll pay online on the next step</p>
      <div className="mt-5">{priceLines}</div>
      {offer.rooms_left <= 2 && p.property_type !== "farmhouse" && p.property_type !== "villa" && (
        <p className="mt-5 rounded-xl bg-[#F7F7F7] px-4 py-3 text-sm">
          💎 <span className="font-semibold">Rare find tonight.</span> Only {offer.rooms_left} room{offer.rooms_left > 1 ? "s" : ""} left.
        </p>
      )}
    </div>
  );

  return (
    <>
      <ListingView p={p} badge={off > 0 ? `${off}% off tonight` : null} latestCheckin={offer.latest_checkin} bookingBox={bookingBox} />
      {/* Phone: sticky bottom bar like Airbnb */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line px-5 py-3 flex items-center justify-between">
        <div>
          <p className="text-sm">
            <span className="text-muted line-through">{rupees(p.normal_price)}</span>{" "}
            <span className="font-semibold">{rupees(offer.price)}</span> tonight
          </p>
          <p className="text-xs underline">
            {stay.checkIn} – {stay.checkOut}
          </p>
        </div>
        <button onClick={() => setStep("confirm")} className="bg-clay text-white font-semibold rounded-xl px-6 py-3">
          Reserve
        </button>
      </div>
    </>
  );
}
