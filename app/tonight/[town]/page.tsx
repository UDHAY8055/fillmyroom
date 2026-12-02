"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import PlaceSearch from "@/components/PlaceSearch";
import { findPlace, slugify } from "@/lib/places";
import { nightDate, stayDates } from "@/lib/night";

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
    photos: string[];
  };
};

const TYPE_STYLE: Record<string, { emoji: string; label: string; from: string; to: string }> = {
  room: { emoji: "🛏️", label: "Room", from: "#D9B39A", to: "#A65A35" },
  homestay: { emoji: "🏡", label: "Homestay", from: "#C9B48F", to: "#7A6142" },
  farmhouse: { emoji: "🌾", label: "Farmhouse", from: "#A9B88A", to: "#5E7044" },
  villa: { emoji: "🏰", label: "Villa", from: "#B9A6C2", to: "#6B5A78" },
};

const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");

export default function TonightPage() {
  const router = useRouter();
  const { town } = useParams<{ town: string }>();
  const guests = Number(useSearchParams().get("guests")) || 1;

  const place = findPlace(town);
  const townName =
    place?.name ??
    town
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");

  const [night, setNight] = useState("");
  const [offers, setOffers] = useState<Offer[] | null>(null);

  useEffect(() => {
    const n = nightDate();
    setNight(n);
    supabase
      .from("tonight_offers")
      .select(
        "id, price, rooms_left, latest_checkin, properties!inner(name, property_type, town, address, normal_price, max_guests, photos)"
      )
      .eq("offer_date", n)
      .eq("properties.town", townName)
      .gte("properties.max_guests", guests)
      .gt("rooms_left", 0)
      .order("price")
      .then(({ data }) => setOffers((data ?? []) as unknown as Offer[]));
  }, [townName, guests]);

  const stay = night ? stayDates(night) : null;

  return (
    <main className="max-w-7xl mx-auto px-5 py-6 w-full">
      {/* Compact search */}
      <div className="max-w-md">
        <div className="flex items-center gap-3 rounded-full border border-line shadow-[0_4px_14px_rgba(0,0,0,0.08)] px-5 py-2.5">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <PlaceSearch
            key={townName}
            initialValue={townName}
            placeholder="Search another place"
            onSelect={(p) =>
              router.push(`/tonight/${slugify(p.name)}${guests > 1 ? `?guests=${guests}` : ""}`)
            }
            inputClassName="w-full bg-transparent text-sm font-semibold outline-none placeholder:text-muted placeholder:font-normal"
          />
        </div>
      </div>

      <h1 className="mt-7 text-3xl font-bold tracking-tight">Tonight in {townName} 🌙</h1>
      <p className="mt-1 text-muted">
        {place ? `${place.state} · ` : ""}
        {stay ? `Night of ${stay.checkIn} · check out 11 AM, ${stay.checkOut}` : "Tonight"}
        {guests > 1 ? ` · ${guests} guests` : ""}
      </p>

      {/* Loading */}
      {offers === null && (
        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-8">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="animate-pulse">
              <div className="aspect-square rounded-2xl bg-gray-100" />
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
          <h2 className="mt-3 text-xl font-semibold">No rooms in {townName} yet</h2>
          <p className="mt-1 text-muted">
            Owners post empty rooms through the evening and night. Check again soon, or search a nearby place.
          </p>
          <Link
            href="/"
            className="inline-block mt-5 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition"
          >
            Back to home
          </Link>
        </div>
      )}

      {/* Listings */}
      {offers !== null && offers.length > 0 && (
        <>
          <p className="mt-6 text-sm font-semibold">
            {offers.length} {offers.length === 1 ? "place" : "places"} · pay at the property
          </p>
          <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-8">
            {offers.map((o) => {
              const p = o.properties;
              const s = TYPE_STYLE[p.property_type] ?? TYPE_STYLE.room;
              const off = Math.round((1 - o.price / p.normal_price) * 100);
              const whole = p.property_type === "farmhouse" || p.property_type === "villa";
              return (
                <Link key={o.id} href={`/book/${o.id}`} className="group">
                  <div
                    className="relative aspect-square rounded-2xl overflow-hidden grid place-items-center text-6xl transition group-hover:brightness-95"
                    style={{ backgroundImage: `linear-gradient(135deg, ${s.from}, ${s.to})` }}
                  >
                    {p.photos?.[0] ? (
                      <img src={p.photos[0]} alt={p.name} className="absolute inset-0 w-full h-full object-cover" />
                    ) : (
                      s.emoji
                    )}
                    {off > 0 && (
                      <span className="absolute top-3 left-3 bg-white text-ink text-xs font-semibold rounded-full px-3 py-1 shadow">
                        {off}% off tonight
                      </span>
                    )}
                    {!whole && o.rooms_left <= 2 && (
                      <span className="absolute bottom-3 left-3 bg-black/60 text-white text-xs font-semibold rounded-full px-3 py-1">
                        Only {o.rooms_left} left
                      </span>
                    )}
                  </div>
                  <h3 className="mt-3 text-sm font-semibold truncate">
                    {s.label} in {p.town}
                  </h3>
                  <p className="text-sm text-muted truncate">{p.name}</p>
                  <p className="text-sm text-muted">
                    Up to {p.max_guests} guests · check in by {o.latest_checkin}
                  </p>
                  <p className="text-sm mt-0.5">
                    <span className="font-semibold">{rupees(o.price)}</span>{" "}
                    <span className="text-muted line-through">{rupees(p.normal_price)}</span> night
                  </p>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </main>
  );
}