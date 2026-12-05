"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { nightDate, stayDates } from "@/lib/night";

type Offer = {
  id: string;
  price: number;
  rooms_left: number;
  latest_checkin: string;
  offer_date: string;
  properties: {
    name: string;
    property_type: string;
    town: string;
    address: string;
    normal_price: number;
    max_guests: number;
    photos: string[];
  };
};

const TYPE_STYLE: Record<string, { emoji: string; label: string; from: string; to: string }> = {
  room: { emoji: "🛏️", label: "Room", from: "#D9B39A", to: "#A65A35" },
  homestay: { emoji: "🏡", label: "Homestay", from: "#C9B48F", to: "#7A6142" },
  farmhouse: { emoji: "🌾", label: "Farmhouse", from: "#A9B88A", to: "#5E7044" },
  villa: { emoji: "🏰", label: "Villa", from: "#B9A6C2", to: "#6B5A78" },
};

const ARRIVAL_TIMES = [
  "9:00 PM", "10:00 PM", "11:00 PM", "12:00 AM",
  "1:00 AM", "2:00 AM", "3:00 AM", "4:00 AM",
];

const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");

export default function BookPage() {
  const { offerId } = useParams<{ offerId: string }>();
  const [offer, setOffer] = useState<Offer | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [arrival, setArrival] = useState("11:00 PM");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [bookingId, setBookingId] = useState("");
  const [viewer, setViewer] = useState<number | null>(null);

  useEffect(() => {
    supabase
      .from("tonight_offers")
      .select(
        "id, price, rooms_left, latest_checkin, offer_date, properties(name, property_type, town, address, normal_price, max_guests, photos)"
      )
      .eq("id", offerId)
      .maybeSingle()
      .then(({ data }) => setOffer((data as unknown as Offer) ?? null));
  }, [offerId]);

  async function sendRequest(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setError("");
    const id = crypto.randomUUID();
    const { error } = await supabase.from("bookings").insert({
      id,
      offer_id: offerId,
      guest_name: name,
      guest_phone: phone,
      arrival_time: arrival,
    });
    setSending(false);
    if (error) setError("Something went wrong. Please try again.");
    else setBookingId(id);
  }

  // Loading
  if (offer === undefined) {
    return (
      <main className="max-w-5xl mx-auto px-5 py-8 w-full animate-pulse">
        <div className="h-8 w-72 rounded bg-gray-100" />
        <div className="mt-6 aspect-[16/7] rounded-3xl bg-gray-100" />
      </main>
    );
  }

  // Not available (booked, removed, or that night is over)
  if (offer === null || offer.rooms_left < 1 || offer.offer_date !== nightDate()) {
    return (
      <main className="max-w-xl mx-auto px-5 py-16 w-full text-center">
        <div className="text-4xl">😕</div>
        <h1 className="mt-3 text-2xl font-bold">This room is no longer available</h1>
        <p className="mt-1 text-muted">Someone booked it first, the owner removed it, or that night is over.</p>
        <Link
          href="/"
          className="inline-block mt-6 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition"
        >
          Find another room
        </Link>
      </main>
    );
  }

  const p = offer.properties;
  const photos = p.photos ?? [];
  const s = TYPE_STYLE[p.property_type] ?? TYPE_STYLE.room;
  const off = Math.round((1 - offer.price / p.normal_price) * 100);
  const stay = stayDates(offer.offer_date);

  // Success
  if (bookingId) {
    return (
      <main className="max-w-md mx-auto px-5 py-14 w-full">
        <div className="rounded-3xl border border-line shadow-[0_6px_20px_rgba(0,0,0,0.08)] p-8 text-center">
          <div className="text-5xl">✅</div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">Request sent to {p.name}</h1>
          <p className="mt-2 text-muted">
            The owner will call you on <span className="text-ink font-semibold">{phone}</span> to confirm.
          </p>
          <div className="mt-6 rounded-2xl bg-clay-light p-5 text-left space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted">Booking ID</span>
              <span className="font-semibold">{bookingId.slice(0, 8).toUpperCase()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted">Stay</span>
              <span className="font-semibold">Night of {stay.checkIn}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted">Arriving around</span>
              <span className="font-semibold">{arrival}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted">Check out by</span>
              <span className="font-semibold">11 AM, {stay.checkOut}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted">Pay at property</span>
              <span className="font-semibold text-clay">{rupees(offer.price)}</span>
            </div>
          </div>
          <Link
            href={`/booking/${bookingId}`}
            className="mt-6 block w-full bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl py-3.5 transition"
          >
            Track your booking
          </Link>
          <p className="mt-3 text-xs text-muted">
            Bookmark that page. It shows the owner&apos;s number and directions once they confirm.
          </p>
        </div>
      </main>
    );
  }

  // Listing + booking box
  return (
    <main className="max-w-5xl mx-auto px-5 py-8 w-full">
      <Link href="/" className="text-sm text-muted hover:text-ink">
        ← Back
      </Link>
      <h1 className="mt-3 text-3xl font-bold tracking-tight">{p.name}</h1>
      <p className="mt-1 text-muted">
        {s.label} · {p.town}
      </p>

    {photos.length > 0 ? (
        <div className="relative mt-6 grid grid-cols-4 grid-rows-2 gap-2 aspect-[16/9] sm:aspect-[16/7] rounded-3xl overflow-hidden bg-gray-100">
          {photos.slice(0, 5).map((url, i) => (
            <img
              key={url}
              src={url}
              alt={p.name}
              onClick={() => setViewer(i)}
              className={`w-full h-full object-cover cursor-pointer hover:brightness-90 transition ${
                i === 0
                  ? photos.length === 1
                    ? "col-span-4 row-span-2"
                    : "col-span-4 sm:col-span-2 row-span-2"
                  : "hidden sm:block"
              }`}
            />
          ))}
          {off > 0 && (
            <span className="absolute top-4 left-4 bg-white text-ink text-sm font-semibold rounded-full px-4 py-1.5 shadow">
              {off}% off tonight
            </span>
          )}
          <button
            type="button"
            onClick={() => setViewer(0)}
            className="absolute bottom-4 right-4 bg-white text-sm font-semibold rounded-lg px-3 py-1.5 shadow border border-ink/20 hover:bg-gray-50"
          >
            ▦ Show all photos
          </button>
        </div>
      ) : (
        <div
          className="relative mt-6 aspect-[16/9] sm:aspect-[16/7] rounded-3xl grid place-items-center text-7xl"
          style={{ backgroundImage: `linear-gradient(135deg, ${s.from}, ${s.to})` }}
        >
          {s.emoji}
          {off > 0 && (
            <span className="absolute top-4 left-4 bg-white text-ink text-sm font-semibold rounded-full px-4 py-1.5 shadow">
              {off}% off tonight
            </span>
          )}
        </div>
      )}

      {/* Full-screen photo viewer */}
      {viewer !== null && photos.length > 0 && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
          onClick={() => setViewer(null)}
        >
          <button className="absolute top-5 right-6 text-white text-4xl" aria-label="Close">
            ×
          </button>
          <img
            src={photos[viewer]}
            alt={p.name}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-[92vw] rounded-xl object-contain"
          />
          {photos.length > 1 && (
            <>
              <button
                aria-label="Previous photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setViewer((viewer - 1 + photos.length) % photos.length);
                }}
                className="absolute left-4 w-11 h-11 rounded-full bg-white/90 text-2xl grid place-items-center"
              >
                ‹
              </button>
              <button
                aria-label="Next photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setViewer((viewer + 1) % photos.length);
                }}
                className="absolute right-4 w-11 h-11 rounded-full bg-white/90 text-2xl grid place-items-center"
              >
                ›
              </button>
            </>
          )}
          <p className="absolute bottom-6 text-white/80 text-sm">
            {viewer + 1} / {photos.length}
          </p>
        </div>
      )}

      <div className="mt-8 grid md:grid-cols-[1fr_360px] gap-10 items-start">
        {/* Details */}
        <div>
          <h2 className="text-xl font-semibold">
            {s.label} for up to {p.max_guests} guests
          </h2>
          <p className="mt-1 text-muted">📍 {p.address}</p>

          <div className="mt-6 border-t border-line pt-6 space-y-5">
            <div className="flex gap-4">
              <span className="text-2xl">🌙</span>
              <div>
                <h3 className="font-semibold">Late check-in until {offer.latest_checkin}</h3>
                <p className="text-sm text-muted">Made for travellers arriving late, even after midnight.</p>
              </div>
            </div>
            <div className="flex gap-4">
              <span className="text-2xl">🧳</span>
              <div>
                <h3 className="font-semibold">Check out by 11 AM, {stay.checkOut}</h3>
                <p className="text-sm text-muted">You pay for the night of {stay.checkIn}, whatever time you arrive.</p>
              </div>
            </div>
            <div className="flex gap-4">
              <span className="text-2xl">💵</span>
              <div>
                <h3 className="font-semibold">Pay at the property</h3>
                <p className="text-sm text-muted">No online payment. Pay the owner when you arrive.</p>
              </div>
            </div>
            <div className="flex gap-4">
              <span className="text-2xl">📞</span>
              <div>
                <h3 className="font-semibold">Owner confirms by phone</h3>
                <p className="text-sm text-muted">You'll get a call to confirm your room.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Booking box */}
        <form
          onSubmit={sendRequest}
          className="md:sticky md:top-24 rounded-3xl border border-line shadow-[0_6px_20px_rgba(0,0,0,0.10)] p-6"
        >
          <p>
            <span className="text-2xl font-bold">{rupees(offer.price)}</span>{" "}
            <span className="text-muted line-through">{rupees(p.normal_price)}</span>{" "}
            <span className="text-muted">night</span>
          </p>

          <div className="mt-4 rounded-xl bg-clay-light px-4 py-3 text-sm">
            <p>
              <span className="font-semibold">Night of {stay.checkIn}</span> · check in anytime
            </p>
            <p className="text-muted">Check out by 11 AM, {stay.checkOut}</p>
          </div>

          <div className="mt-4 rounded-xl border border-gray-300 overflow-hidden">
            <label className="block px-4 py-2 border-b border-gray-300">
              <span className="block text-[11px] font-bold uppercase tracking-wide">Your name</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="w-full outline-none text-sm py-1"
              />
            </label>
            <label className="block px-4 py-2 border-b border-gray-300">
              <span className="block text-[11px] font-bold uppercase tracking-wide">Phone</span>
              <input
                required
                type="tel"
                pattern="[0-9 +]{10,15}"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className="w-full outline-none text-sm py-1"
              />
            </label>
            <label className="block px-4 py-2">
              <span className="block text-[11px] font-bold uppercase tracking-wide">Arriving around</span>
              <select
                value={arrival}
                onChange={(e) => setArrival(e.target.value)}
                className="w-full outline-none text-sm py-1 bg-transparent -ml-1"
              >
                {ARRIVAL_TIMES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          </div>

          <button
            disabled={sending}
            className="mt-4 w-full bg-clay hover:bg-clay-dark disabled:opacity-60 text-white font-semibold rounded-xl py-3.5 transition"
          >
            {sending ? "Sending…" : "Request to book"}
          </button>
          <p className="mt-3 text-center text-xs text-muted">You won't be charged now</p>
          {error && <p className="mt-2 text-center text-sm text-red-600">{error}</p>}

          <div className="mt-5 border-t border-line pt-4 flex justify-between font-semibold">
            <span>Pay at property</span>
            <span>{rupees(offer.price)}</span>
          </div>
        </form>
      </div>
    </main>
  );
}