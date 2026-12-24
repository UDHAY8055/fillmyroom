"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import BookingRequests from "./BookingRequests";
import { nightDate } from "@/lib/night";

type Offer = {
  id: string;
  price: number;
  rooms_left: number;
  latest_checkin: string;
  auto?: boolean;
};

const CHECKIN_TIMES = ["10:00 PM", "11:00 PM", "11:59 PM", "1:00 AM", "2:00 AM", "3:00 AM", "4:00 AM"];

function todayIST() {
  return nightDate();
}

const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");

const inputClass =
  "w-full rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-ink bg-white";

export default function TonightOffer({
  propertyId,
  normalPrice,
  wholePlace,
}: {
  propertyId: string;
  normalPrice: number;
  wholePlace: boolean;
}) {
  const [offer, setOffer] = useState<Offer | null | undefined>(undefined);
  const [price, setPrice] = useState(String(Math.round(normalPrice / 2)));
  const [rooms, setRooms] = useState("1");
  const [checkin, setCheckin] = useState("11:59 PM");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase
      .from("tonight_offers")
      .select("id, price, rooms_left, latest_checkin, auto")
      .eq("property_id", propertyId)
      .eq("offer_date", todayIST())
      .limit(1)
      .then(({ data }) => setOffer((data?.[0] as Offer) ?? null));
  }, [propertyId]);

  async function postOffer(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const { data, error } = await supabase
      .from("tonight_offers")
      .insert({
        property_id: propertyId,
        offer_date: todayIST(),
        price: Number(price),
        rooms_left: wholePlace ? 1 : Number(rooms),
        latest_checkin: checkin,
      })
      .select("id, price, rooms_left, latest_checkin")
      .single();
    setSaving(false);
    if (error) setError(error.message);
    else setOffer(data as Offer);
  }

  async function removeOffer() {
    if (!offer) return;
    if (!window.confirm("Remove tonight's offer? Its booking requests will be removed too.")) return;
    const { error } = await supabase.from("tonight_offers").delete().eq("id", offer.id);
    if (error) setError(error.message);
    else setOffer(null);
  }

  const off = Math.round((1 - Number(price) / normalPrice) * 100);

  if (offer === undefined) {
    return <div className="h-40 rounded-3xl bg-gray-100 animate-pulse" />;
  }

  // ---------- Post form ----------
  if (offer === null) {
    return (
      <form
        onSubmit={postOffer}
        className="rounded-3xl border-2 border-clay bg-clay-light/40 p-6 space-y-5"
      >
        <div>
          <h2 className="text-xl font-semibold">Room still empty tonight? 🌙</h2>
          <p className="text-sm text-muted">Stays live until 6 AM, for guests arriving after midnight.</p>
        </div>

        <div>
          <span className="text-sm font-semibold">Tonight's price</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {[30, 40, 50].map((pct) => {
              const value = String(Math.round(normalPrice * (1 - pct / 100)));
              const active = price === value;
              return (
                <button
                  type="button"
                  key={pct}
                  onClick={() => setPrice(value)}
                  className={`rounded-full px-4 py-2 text-sm font-semibold border transition ${
                    active ? "bg-ink text-white border-ink" : "bg-white border-gray-300 hover:border-ink"
                  }`}
                >
                  {pct}% off · {rupees(Number(value))}
                </button>
              );
            })}
          </div>
          <input
            required
            type="number"
            min="100"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className={`mt-3 ${inputClass}`}
          />
          <p className="mt-1 text-xs text-muted">
            {off > 0 ? `${off}% off your usual ${rupees(normalPrice)}` : `Your usual price is ${rupees(normalPrice)}`}
          </p>
        </div>

        <div className={`grid gap-4 ${wholePlace ? "" : "sm:grid-cols-2"}`}>
          {!wholePlace && (
            <label className="block">
              <span className="text-sm font-semibold">Rooms free tonight</span>
              <input
                required
                type="number"
                min="1"
                value={rooms}
                onChange={(e) => setRooms(e.target.value)}
                className={`mt-1 ${inputClass}`}
              />
            </label>
          )}
          <label className="block">
            <span className="text-sm font-semibold">Guests can check in until</span>
            <select value={checkin} onChange={(e) => setCheckin(e.target.value)} className={`mt-1 ${inputClass}`}>
              {CHECKIN_TIMES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          disabled={saving}
          className="w-full bg-clay hover:bg-clay-dark disabled:opacity-60 text-white font-semibold rounded-xl py-3.5 transition"
        >
          {saving ? "Posting…" : "Post for tonight"}
        </button>
      </form>
    );
  }

  // ---------- Live / filled card ----------
  const filled = offer.rooms_left < 1;
  return (
    <div className="space-y-6">
      <div
        className={`rounded-3xl p-6 ${
          filled ? "bg-green-50 border border-green-200" : "bg-clay text-white"
        }`}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className={`text-xs font-bold uppercase tracking-wide ${filled ? "text-green-700" : "text-white/80"}`}>
              {filled ? "Filled for tonight 🎉" : "● Live tonight"}
              {offer.auto && " · 🤖 posted by Autopilot"}
            </p>
            <p className="mt-2">
              <span className="text-3xl font-bold">{rupees(offer.price)}</span>{" "}
              <span className={filled ? "text-muted" : "text-white/70"}>usually {rupees(normalPrice)}</span>
            </p>
            <p className={`mt-1 text-sm ${filled ? "text-muted" : "text-white/85"}`}>
              {filled
                ? "All booked. Travellers no longer see this offer."
                : `${wholePlace ? "Whole place" : `${offer.rooms_left} room${offer.rooms_left > 1 ? "s" : ""} left`} · check-in until ${offer.latest_checkin}`}
            </p>
          </div>
          <button
            onClick={removeOffer}
            className={`shrink-0 text-sm font-semibold rounded-full px-4 py-2 border transition ${
              filled
                ? "border-gray-300 bg-white hover:bg-gray-50"
                : "border-white/50 hover:bg-white/10"
            }`}
          >
            {filled ? "Remove & post new" : "Remove"}
          </button>
        </div>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      </div>

      <BookingRequests
        offerId={offer.id}
        roomsLeft={offer.rooms_left}
        onRoomsLeftChange={(n) => setOffer({ ...offer, rooms_left: n })}
      />
    </div>
  );
}