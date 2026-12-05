"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { nightDate, stayDates } from "@/lib/night";
import { addTrip } from "@/lib/local";
import { slugify } from "@/lib/places";
import { discount, rupees, typeStyle } from "@/lib/listing";
import PhotoGallery from "@/components/PhotoGallery";
import HeartButton from "@/components/HeartButton";
import ShareButton from "@/components/ShareButton";
import PlaceExtras from "@/components/PlaceExtras";

type Offer = {
  id: string;
  price: number;
  rooms_left: number;
  latest_checkin: string;
  offer_date: string;
  properties: {
    id: string;
    name: string;
    property_type: string;
    town: string;
    address: string;
    normal_price: number;
    max_guests: number;
    photos: string[];
    description: string;
    amenities: string[];
  };
};

const ARRIVAL_TIMES = [
  "9:00 PM", "10:00 PM", "11:00 PM", "12:00 AM",
  "1:00 AM", "2:00 AM", "3:00 AM", "4:00 AM", "5:00 AM",
];

export default function BookPage() {
  const { offerId } = useParams<{ offerId: string }>();
  const [offer, setOffer] = useState<Offer | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [arrival, setArrival] = useState("11:00 PM");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [bookingId, setBookingId] = useState("");

  useEffect(() => {
    supabase
      .from("tonight_offers")
      .select(
        "id, price, rooms_left, latest_checkin, offer_date, properties(id, name, property_type, town, address, normal_price, max_guests, photos, description, amenities)"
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
    if (error) {
      setError("Something went wrong. Please try again.");
    } else {
      addTrip(id);
      setBookingId(id);
    }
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
  const s = typeStyle(p.property_type);
  const off = discount(offer.price, p.normal_price);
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
      <Link href={`/tonight/${slugify(p.town)}`} className="text-sm text-muted hover:text-ink">
        ← Tonight in {p.town}
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{p.name}</h1>
          <p className="mt-1 text-muted">
            {s.label} · {p.town}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <ShareButton title={`${p.name} · ${s.label} in ${p.town}`} text={`Tonight for ${rupees(offer.price)} on FillMyRoom`} />
          <span className="rounded-lg px-2 py-1.5 hover:bg-gray-100">
            <HeartButton propertyId={p.id} withLabel />
          </span>
        </div>
      </div>

      <PhotoGallery
        photos={photos}
        name={p.name}
        propertyType={p.property_type}
        badge={off > 0 ? `${off}% off tonight` : null}
      />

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
                <h3 className="font-semibold">Owner confirms quickly</h3>
                <p className="text-sm text-muted">You&apos;ll get a call, and your booking page turns green.</p>
              </div>
            </div>
          </div>
          <PlaceExtras propertyId={p.id} description={p.description} amenities={p.amenities} />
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
          <p className="mt-3 text-center text-xs text-muted">You won&apos;t be charged now</p>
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