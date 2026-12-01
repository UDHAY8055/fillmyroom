"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

const ARRIVAL_TIMES = ["9:00 PM", "10:00 PM", "11:00 PM", "12:00 AM", "1:00 AM", "2:00 AM"];

export default function BookRoom() {
  const { offerId } = useParams<{ offerId: string }>();

  const [offer, setOffer] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [arrival, setArrival] = useState("11:00 PM");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [sentId, setSentId] = useState<string | null>(null);

  // Load the offer the traveller clicked on
  useEffect(() => {
    supabase
      .from("tonight_offers")
      .select(
        "id, price, rooms_left, latest_checkin, properties!inner(name, property_type, town, address, normal_price, max_guests)"
      )
      .eq("id", offerId)
      .maybeSingle()
      .then(({ data }) => {
        setOffer(data);
        setLoading(false);
      });
  }, [offerId]);

  // Save the booking request
  async function sendRequest(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setMessage("");

    const id = crypto.randomUUID(); // our own booking ID, so we can show it to the traveller
    const { error } = await supabase.from("bookings").insert({
      id,
      offer_id: offerId,
      guest_name: name,
      guest_phone: phone,
      arrival_time: arrival,
    });

    setSending(false);
    if (error) return setMessage(error.message);
    setSentId(id);
  }

  if (loading) return <p className="p-8 text-gray-500">Loading…</p>;

  // Offer not found (removed by owner, or wrong link)
  if (!offer || offer.rooms_left < 1) {
    return (
      <main className="min-h-screen w-full max-w-md mx-auto p-6 flex flex-col gap-4">
        <h1 className="text-2xl font-bold">This room is no longer available 😕</h1>
        <p className="text-gray-600">The owner may have filled it already.</p>
        <Link href="/" className="text-indigo-600 font-medium">
          ← See other rooms tonight
        </Link>
      </main>
    );
  }

  const p = offer.properties;

  // Request sent successfully
  if (sentId) {
    return (
      <main className="min-h-screen w-full max-w-md mx-auto p-6 flex flex-col gap-4">
        <p className="text-5xl">✅</p>
        <h1 className="text-2xl font-bold">Request sent to {p.name}</h1>
        <p className="text-gray-600">
          The owner will confirm shortly. Keep your phone handy: they may call you on {phone}.
        </p>
        <div className="border rounded-2xl p-5 flex flex-col gap-1 text-sm">
          <p>
            <span className="text-gray-500">Booking ID:</span>{" "}
            <span className="font-mono font-semibold">{sentId.slice(0, 8).toUpperCase()}</span>
          </p>
          <p>
            <span className="text-gray-500">Arriving around:</span> {arrival}
          </p>
          <p>
            <span className="text-gray-500">Pay at the property:</span> ₹
            {offer.price.toLocaleString("en-IN")}
          </p>
        </div>
        <Link href="/" className="text-indigo-600 font-medium">
          ← Back to FillMyRoom
        </Link>
      </main>
    );
  }

  // Booking form
  return (
    <main className="min-h-screen w-full max-w-md mx-auto p-6 flex flex-col gap-6">
      <Link href={`/tonight/${p.town.toLowerCase()}`} className="text-sm text-gray-500">
        ← Tonight in {p.town}
      </Link>

      <h1 className="text-2xl font-bold">Request to book</h1>

      {/* Room summary */}
      <div className="border rounded-2xl p-5 flex flex-col gap-1">
        <h2 className="text-lg font-bold">{p.name}</h2>
        <p className="text-sm text-gray-500">
          {p.town}
          {p.address ? ` · ${p.address}` : ""}
        </p>
        <p className="mt-2">
          <span className="text-2xl font-bold">₹{offer.price.toLocaleString("en-IN")}</span>{" "}
          <span className="text-sm text-gray-500 line-through">
            ₹{p.normal_price.toLocaleString("en-IN")}
          </span>
        </p>
        <p className="text-sm text-gray-600">
          Tonight only · Check in by {offer.latest_checkin} · Checkout 11:00 AM
        </p>
      </div>

      {/* Traveller details */}
      <form onSubmit={sendRequest} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Your name
          <input
            className="border rounded-lg px-4 py-3"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </label>

        <label className="flex flex-col gap-1 text-sm font-medium">
          Phone number
          <input
            className="border rounded-lg px-4 py-3"
            type="tel"
            placeholder="10-digit mobile number"
            pattern="[0-9 +]{10,15}"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
          />
        </label>

        <label className="flex flex-col gap-1 text-sm font-medium">
          Arriving around
          <select
            className="border rounded-lg px-4 py-3"
            value={arrival}
            onChange={(e) => setArrival(e.target.value)}
          >
            {ARRIVAL_TIMES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>

        <button
          type="submit"
          disabled={sending}
          className="bg-indigo-600 text-white rounded-lg py-3 font-semibold disabled:opacity-50"
        >
          {sending ? "Sending…" : "Send request"}
        </button>

        <p className="text-xs text-gray-500 text-center">
          No online payment. Pay ₹{offer.price.toLocaleString("en-IN")} at the property.
        </p>

        {message && <p className="text-sm text-red-600">{message}</p>}
      </form>
    </main>
  );
}