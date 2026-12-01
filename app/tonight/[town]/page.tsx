"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Offer = {
  id: string;
  price: number;
  rooms_left: number;
  latest_checkin: string;
  properties: {
    name: string;
    property_type: string;
    town: string;
    address: string;
    normal_price: number;
    max_guests: number;
  };
};

const TYPE_STYLE: Record<string, { emoji: string; label: string; from: string; to: string }> = {
  room: { emoji: "🛏️", label: "Room", from: "#D9B39A", to: "#A65A35" },
  homestay: { emoji: "🏡", label: "Homestay", from: "#C9B48F", to: "#7A6142" },
  farmhouse: { emoji: "🌾", label: "Farmhouse", from: "#A9B88A", to: "#5E7044" },
  villa: { emoji: "🏰", label: "Villa", from: "#B9A6C2", to: "#6B5A78" },
};

function todayIST() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");

export default function TonightPage() {
  const { town } = useParams<{ town: string }>();
  const townName = town.charAt(0).toUpperCase() + town.slice(1);
  const [offers, setOffers] = useState<Offer[] | null>(null);

  useEffect(() => {
    supabase
      .from("tonight_offers")
      .select(
        "id, price, rooms_left, latest_checkin, properties!inner(name, property_type, town, address, normal_price, max_guests)"
      )
      .eq("offer_date", todayIST())
      .eq("properties.town", townName)
      .gt("rooms_left", 0)
      .order("price")
      .then(({ data }) => setOffers((data ?? []) as unknown as Offer[]));
  }, [townName]);

  return (
    <main className="max-w-6xl mx-auto px-5 py-8 w-full">
      <Link href="/" className="text-sm text-muted hover:text-ink">
        ← All towns
      </Link>
      <h1 className="mt-3 text-3xl font-bold tracking-tight">Tonight in {townName} 🌙</h1>
      <p className="mt-1 text-muted">
        {offers === null
          ? "Finding rooms…"
          : `${offers.length} ${offers.length === 1 ? "place" : "places"} · pay at the property`}
      </p>

      {/* Loading skeleton */}
      {offers === null && (
        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-8">
          {[1, 2, 3].map((i) => (
            <div key={i} className="animate-pulse">
              <div className="aspect-[4/3] rounded-2xl bg-gray-100" />
              <div className="mt-3 h-4 w-2/3 rounded bg-gray-100" />
              <div className="mt-2 h-4 w-1/3 rounded bg-gray-100" />
            </div>
          ))}
        </div>
      )}

      {/* Empty */}
      {offers !== null && offers.length === 0 && (
        <div className="mt-8 rounded-3xl border border-line p-10 text-center">
          <div className="text-4xl">🌙</div>
          <h2 className="mt-3 text-xl font-semibold">No rooms left in {townName} tonight</h2>
          <p className="mt-1 text-muted">Owners post empty rooms through the evening. Check again soon, or try another town.</p>
          <Link
            href="/"
            className="inline-block mt-5 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition"
          >
            See other towns
          </Link>
        </div>
      )}

      {/* Listings */}
      {offers !== null && offers.length > 0 && (
        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-8">
          {offers.map((o) => {
            const p = o.properties;
            const s = TYPE_STYLE[p.property_type] ?? TYPE_STYLE.room;
            const off = Math.round((1 - o.price / p.normal_price) * 100);
            return (
              <Link key={o.id} href={`/book/${o.id}`} className="group">
                <div
                  className="relative aspect-[4/3] rounded-2xl grid place-items-center text-6xl transition group-hover:scale-[1.02]"
                  style={{ backgroundImage: `linear-gradient(135deg, ${s.from}, ${s.to})` }}
                >
                  {s.emoji}
                  {off > 0 && (
                    <span className="absolute top-3 left-3 bg-white text-ink text-xs font-semibold rounded-full px-3 py-1 shadow">
                      {off}% off tonight
                    </span>
                  )}
                  {o.rooms_left <= 2 && p.property_type !== "farmhouse" && p.property_type !== "villa" && (
                    <span className="absolute bottom-3 left-3 bg-black/60 text-white text-xs font-semibold rounded-full px-3 py-1">
                      Only {o.rooms_left} left
                    </span>
                  )}
                </div>
                <h3 className="mt-3 font-semibold truncate">{p.name}</h3>
                <p className="text-sm text-muted">
                  {s.label} · up to {p.max_guests} guests
                </p>
                <p className="text-sm text-muted">Check in by {o.latest_checkin}</p>
                <p className="mt-1">
                  <span className="font-semibold">{rupees(o.price)}</span>{" "}
                  <span className="text-sm text-muted line-through">{rupees(p.normal_price)}</span>{" "}
                  <span className="text-sm">night</span>
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}