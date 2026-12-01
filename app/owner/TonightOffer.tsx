"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import BookingRequests from "./BookingRequests";

type Offer = {
  id: string;
  offer_date: string;
  price: number;
  rooms_left: number;
  latest_checkin: string;
};

// Today's date in India time, like "2026-12-01"
function todayIST() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

const CHECKIN_TIMES = ["10:00 PM", "11:00 PM", "11:59 PM", "1:00 AM", "2:00 AM"];

export default function TonightOffer({
  propertyId,
  normalPrice,
  wholePlace,
}: {
  propertyId: string;
  normalPrice: number;
  wholePlace: boolean;
}) {
  const [offer, setOffer] = useState<Offer | null>(null);
  const [loading, setLoading] = useState(true);
  const [price, setPrice] = useState(String(Math.round(normalPrice / 2)));
  const [rooms, setRooms] = useState("1");
  const [checkin, setCheckin] = useState("11:59 PM");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  // Load tonight's offer for this property (if the owner already posted one)
  useEffect(() => {
    supabase
      .from("tonight_offers")
      .select("*")
      .eq("property_id", propertyId)
      .eq("offer_date", todayIST())
      .limit(1)
      .then(({ data }) => {
        setOffer(data && data.length > 0 ? data[0] : null);
        setLoading(false);
      });
  }, [propertyId]);

  async function postOffer(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage("");

    const { data, error } = await supabase
      .from("tonight_offers")
      .insert({
        property_id: propertyId,
        offer_date: todayIST(),
        price: Number(price),
        rooms_left: wholePlace ? 1 : Number(rooms),
        latest_checkin: checkin,
      })
      .select()
      .single();

    setSaving(false);
    if (error) return setMessage(error.message);
    setOffer(data);
  }

  async function removeOffer() {
    if (!offer) return;
    const { error } = await supabase.from("tonight_offers").delete().eq("id", offer.id);
    if (error) return setMessage(error.message);
    setOffer(null);
  }

  const discount = Math.round((1 - Number(price) / normalPrice) * 100);

  if (loading) return <p className="text-gray-500">Loading tonight’s offer…</p>;

  /* ---------- Offer is live ---------- */
  if (offer) {
    const soldOut = offer.rooms_left < 1;
    return (
      <div className="flex flex-col gap-4">
        <div
          className={`border-2 rounded-2xl p-6 flex flex-col gap-2 ${
            soldOut ? "border-green-600 bg-green-50" : "border-indigo-600 bg-indigo-50"
          }`}
        >
          <p
            className={`text-xs uppercase tracking-wide font-semibold ${
              soldOut ? "text-green-700" : "text-indigo-700"
            }`}
          >
            {soldOut ? "Filled for tonight 🎉" : "Live tonight 🌙"}
          </p>
          <p className="text-3xl font-bold">
            ₹{offer.price.toLocaleString("en-IN")}{" "}
            <span className="text-base font-normal text-gray-500">
              usually ₹{normalPrice.toLocaleString("en-IN")}
            </span>
          </p>
          <p className="text-gray-700">
            {soldOut
              ? "All rooms booked. Travellers no longer see this offer."
              : `${wholePlace ? "Whole place" : `${offer.rooms_left} room(s) available`} · Check-in until ${offer.latest_checkin}`}
          </p>
          {!soldOut && (
            <button
              onClick={removeOffer}
              className="self-start mt-2 text-sm text-red-600 border border-red-200 rounded-lg px-3 py-1"
            >
              Remove tonight’s offer
            </button>
          )}
          {message && <p className="text-sm text-red-600">{message}</p>}
        </div>

        <BookingRequests
          offerId={offer.id}
          roomsLeft={offer.rooms_left}
          onRoomsLeftChange={(n) => setOffer({ ...offer, rooms_left: n })}
        />
      </div>
    );
  }

  /* ---------- No offer yet: show the form ---------- */
  return (
    <form
      onSubmit={postOffer}
      className="border-2 border-dashed border-indigo-300 rounded-2xl p-6 flex flex-col gap-4"
    >
      <div>
        <h3 className="text-lg font-bold">Room still empty tonight?</h3>
        <p className="text-sm text-gray-500">
          Post it now. It disappears automatically tomorrow.
        </p>
      </div>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Tonight’s price (₹)
        <input
          type="number"
          min={100}
          className="border rounded-lg px-4 py-3"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          required
        />
        <span className="text-xs text-gray-500 font-normal">
          {discount > 0
            ? `${discount}% off your usual ₹${normalPrice.toLocaleString("en-IN")}`
            : "Tip: around half your usual price fills rooms fastest"}
        </span>
      </label>

      {!wholePlace && (
        <label className="flex flex-col gap-1 text-sm font-medium">
          Rooms free tonight
          <input
            type="number"
            min={1}
            className="border rounded-lg px-4 py-3"
            value={rooms}
            onChange={(e) => setRooms(e.target.value)}
            required
          />
        </label>
      )}

      <label className="flex flex-col gap-1 text-sm font-medium">
        Someone can check guests in until
        <select
          className="border rounded-lg px-4 py-3"
          value={checkin}
          onChange={(e) => setCheckin(e.target.value)}
        >
          {CHECKIN_TIMES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>

      <button
        type="submit"
        disabled={saving}
        className="bg-indigo-600 text-white rounded-lg py-3 font-semibold disabled:opacity-50"
      >
        {saving ? "Posting…" : "Post tonight’s offer 🌙"}
      </button>

      {message && <p className="text-sm text-red-600">{message}</p>}
    </form>
  );
}