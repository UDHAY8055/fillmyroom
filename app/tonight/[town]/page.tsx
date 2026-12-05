"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import PlaceSearch from "@/components/PlaceSearch";
import ListingCard from "@/components/ListingCard";
import { findPlace, slugify } from "@/lib/places";
import { nightDate, stayDates } from "@/lib/night";
import { discount } from "@/lib/listing";
import { fetchRatings, type Rating } from "@/lib/ratings";

type Offer = {
  id: string;
  price: number;
  rooms_left: number;
  latest_checkin: string;
  properties: {
    id: string;
    name: string;
    property_type: string;
    town: string;
    normal_price: number;
    max_guests: number;
    photos: string[];
  };
};

type Property = {
  id: string;
  name: string;
  property_type: string;
  town: string;
  normal_price: number;
  max_guests: number;
  photos: string[];
};

const TYPES = [
  { value: "all", label: "All types" },
  { value: "room", label: "🛏️ Rooms" },
  { value: "homestay", label: "🏡 Homestays" },
  { value: "farmhouse", label: "🌾 Farmhouses" },
  { value: "villa", label: "🏰 Villas" },
];

const BUDGETS = [
  { value: 0, label: "Any price" },
  { value: 1000, label: "Under ₹1,000" },
  { value: 2000, label: "Under ₹2,000" },
  { value: 3500, label: "Under ₹3,500" },
];

const SORTS = [
  { value: "price", label: "Lowest price" },
  { value: "discount", label: "Biggest discount" },
  { value: "rating", label: "Top rated" },
];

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
  const [others, setOthers] = useState<Property[]>([]);
  const [type, setType] = useState("all");
  const [budget, setBudget] = useState(0);
  const [sort, setSort] = useState("price");
  const [ratings, setRatings] = useState<Map<string, Rating>>(new Map());

  useEffect(() => {
    const n = nightDate();
    setNight(n);
    supabase
      .from("tonight_offers")
      .select(
        "id, price, rooms_left, latest_checkin, properties!inner(id, name, property_type, town, normal_price, max_guests, photos)"
      )
      .eq("offer_date", n)
      .eq("properties.town", townName)
      .gte("properties.max_guests", guests)
      .gt("rooms_left", 0)
      .order("price")
      .then(({ data }) => setOffers((data ?? []) as unknown as Offer[]));

    // Other places in this town (not posted tonight) — shown below
    supabase
      .from("properties")
      .select("id, name, property_type, town, normal_price, max_guests, photos")
      .eq("town", townName)
      .eq("approved", true)
      .limit(24)
      .then(({ data }) => {
        const list = (data ?? []) as Property[];
        setOthers(list);
        fetchRatings(list.map((p) => p.id)).then(setRatings);
      });
  }, [townName, guests]);

  const shown = useMemo(() => {
    if (!offers) return null;
    const list = offers.filter(
      (o) =>
        (type === "all" || o.properties.property_type === type) &&
        (budget === 0 || o.price < budget)
    );
    if (sort === "rating") {
      list.sort(
        (a, b) => (ratings.get(b.properties.id)?.avg ?? 0) - (ratings.get(a.properties.id)?.avg ?? 0) || a.price - b.price
      );
    } else if (sort === "discount") {
      list.sort(
        (a, b) =>
          discount(b.price, b.properties.normal_price) - discount(a.price, a.properties.normal_price)
      );
    } else {
      list.sort((a, b) => a.price - b.price);
    }
    return list;
  }, [offers, type, budget, sort, ratings]);

  const postedIds = new Set((offers ?? []).map((o) => o.properties.id));
  const notTonight = others.filter((p) => !postedIds.has(p.id));
  const stay = night ? stayDates(night) : null;
  const chip = (active: boolean) =>
    `whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold transition ${
      active ? "border-ink bg-ink text-white" : "border-gray-300 bg-white hover:border-ink"
    }`;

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

      {/* Filters */}
      <div className="mt-6 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {TYPES.map((t) => (
          <button key={t.value} onClick={() => setType(t.value)} className={chip(type === t.value)}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {BUDGETS.map((b) => (
          <button key={b.value} onClick={() => setBudget(b.value)} className={chip(budget === b.value)}>
            {b.label}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-sm">
          <span className="text-muted">Sort</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-full border border-gray-300 px-3 py-2 font-semibold bg-white"
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Loading */}
      {shown === null && (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-8">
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
      {shown !== null && shown.length === 0 && (
        <div className="mt-8 rounded-3xl border border-line p-10 text-center">
          <div className="text-4xl">🌙</div>
          <h2 className="mt-3 text-xl font-semibold">
            {offers && offers.length > 0 ? "No rooms match these filters" : `No rooms in ${townName} yet tonight`}
          </h2>
          <p className="mt-1 text-muted">
            {offers && offers.length > 0
              ? "Try another type or price."
              : "Owners post empty rooms through the evening and night. Check again soon, or search a nearby place."}
          </p>
          {offers && offers.length > 0 ? (
            <button
              onClick={() => {
                setType("all");
                setBudget(0);
              }}
              className="inline-block mt-5 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition"
            >
              Clear filters
            </button>
          ) : (
            <Link
              href="/"
              className="inline-block mt-5 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition"
            >
              Back to home
            </Link>
          )}
        </div>
      )}

      {/* Listings */}
      {shown !== null && shown.length > 0 && (
        <>
          <p className="mt-6 text-sm font-semibold">
            {shown.length} {shown.length === 1 ? "place" : "places"} available tonight · pay at the property
          </p>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-8">
            {shown.map((o) => (
              <ListingCard
                key={o.id}
                data={{
                  offerId: o.id,
                  propertyId: o.properties.id,
                  name: o.properties.name,
                  propertyType: o.properties.property_type,
                  town: o.properties.town,
                  photo: o.properties.photos?.[0] ?? null,
                  normalPrice: o.properties.normal_price,
                  price: o.price,
                  roomsLeft: o.rooms_left,
                  maxGuests: o.properties.max_guests,
                  latestCheckin: o.latest_checkin,
                  rating: ratings.get(o.properties.id) ?? null,
                }}
              />
            ))}
          </div>
        </>
      )}

      {/* Other places in town */}
      {notTonight.length > 0 && (
        <section className="mt-14">
          <h2 className="text-2xl font-semibold tracking-tight">More places in {townName}</h2>
          <p className="mt-1 text-sm text-muted">
            Not posted for tonight yet. Save them with ♡ and check back later.
          </p>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-8">
            {notTonight.map((p) => (
              <ListingCard
                key={p.id}
                data={{
                  propertyId: p.id,
                  name: p.name,
                  propertyType: p.property_type,
                  town: p.town,
                  photo: p.photos?.[0] ?? null,
                  normalPrice: p.normal_price,
                  maxGuests: p.max_guests,
                  rating: ratings.get(p.id) ?? null,
                }}
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
