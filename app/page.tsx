"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import PlaceSearch from "@/components/PlaceSearch";
import { POPULAR, STATE_COLORS, searchPlaces, slugify, type Place } from "@/lib/places";
import { nightDate, stayDates } from "@/lib/night";
import ListingCard from "@/components/ListingCard";
import { fetchRatings, type Rating } from "@/lib/ratings";

const CATEGORIES = [
  { value: "all", label: "All", emoji: "🌍" },
  { value: "room", label: "Rooms", emoji: "🛏️" },
  { value: "homestay", label: "Homestays", emoji: "🏡" },
  { value: "farmhouse", label: "Farmhouses", emoji: "🌾" },
  { value: "villa", label: "Villas", emoji: "🏰" },
];

type Deal = {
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

function todayIST() {
  return nightDate();
}

const CARD_WIDTH =
  "w-[72%] sm:w-[45%] md:w-[30%] lg:w-[calc((100%-100px)/6)] shrink-0 snap-start";

// A horizontal row with ‹ › arrows, like Airbnb
function Row({ title, href, children }: { title: string; href?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) =>
    ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section className="mt-10">
      <div className="flex items-center justify-between">
        {href ? (
          <Link href={href} className="text-2xl font-semibold tracking-tight hover:underline">
            {title} ›
          </Link>
        ) : (
          <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        )}
        <div className="hidden sm:flex gap-2">
          <button
            onClick={() => scroll(-1)}
            aria-label="Previous"
            className="w-9 h-9 rounded-full border border-line bg-white grid place-items-center text-lg hover:shadow-md transition"
          >
            ‹
          </button>
          <button
            onClick={() => scroll(1)}
            aria-label="Next"
            className="w-9 h-9 rounded-full border border-line bg-white grid place-items-center text-lg hover:shadow-md transition"
          >
            ›
          </button>
        </div>
      </div>
      <div
        ref={ref}
        className="mt-4 flex gap-5 overflow-x-auto snap-x pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
    </section>
  );
}

function toCard(d: Deal, ratings: Map<string, Rating>) {
  const p = d.properties;
  return {
    offerId: d.id,
    propertyId: p.id,
    name: p.name,
    propertyType: p.property_type,
    town: p.town,
    photo: p.photos?.[0] ?? null,
    normalPrice: p.normal_price,
    price: d.price,
    roomsLeft: d.rooms_left,
    maxGuests: p.max_guests,
    latestCheckin: d.latest_checkin,
    rating: ratings.get(p.id) ?? null,
  };
}

export default function Home() {
  const router = useRouter();
  const [category, setCategory] = useState("all");
  const [picked, setPicked] = useState<Place | null>(null);
  const [typed, setTyped] = useState("");
  const [guests, setGuests] = useState(1);
  const [whoOpen, setWhoOpen] = useState(false);
  const [noMatch, setNoMatch] = useState(false);
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [ratings, setRatings] = useState<Map<string, Rating>>(new Map());
  const [night, setNight] = useState("");

  useEffect(() => {
    setNight(stayDates(nightDate()).checkIn);
  }, []);

  useEffect(() => {
    supabase
      .from("tonight_offers")
      .select(
        "id, price, rooms_left, latest_checkin, properties!inner(id, name, property_type, town, normal_price, max_guests, photos)"
      )
      .eq("offer_date", todayIST())
      .gt("rooms_left", 0)
      .order("price")
      .limit(60)
      .then(({ data }) => {
        const list = (data ?? []) as unknown as Deal[];
        setDeals(list);
        fetchRatings(list.map((d) => d.properties.id)).then(setRatings);
      });
  }, []);

  function search(e: React.FormEvent) {
    e.preventDefault();
    const place = picked ?? searchPlaces(typed)[0];
    if (!place) {
      setNoMatch(true);
      return;
    }
    router.push(`/tonight/${slugify(place.name)}${guests > 1 ? `?guests=${guests}` : ""}`);
  }

  const shownDeals =
    deals?.filter((d) => category === "all" || d.properties.property_type === category) ?? null;

  // Towns with at least 2 rooms tonight get their own row (max 4 towns)
  const byTown = new Map<string, Deal[]>();
  shownDeals?.forEach((d) => byTown.set(d.properties.town, [...(byTown.get(d.properties.town) ?? []), d]));
  const townGroups = Array.from(byTown.entries())
    .filter(([, list]) => list.length >= 2)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 4);

  return (
    <main className="w-full">
      {/* Tabs + search */}
      <section className="bg-[#FAFAF8] border-b border-line px-5 pt-6 pb-8">
        <div className="flex justify-center gap-6 sm:gap-10 overflow-x-auto [scrollbar-width:none]">
          {CATEGORIES.map((c) => (
            <button
              key={c.value}
              onClick={() => setCategory(c.value)}
              className={`flex flex-col sm:flex-row items-center gap-1 sm:gap-2 pb-3 border-b-2 whitespace-nowrap transition ${
                category === c.value
                  ? "border-ink text-ink"
                  : "border-transparent text-muted hover:text-ink hover:border-gray-300"
              }`}
            >
              <span className="text-2xl">{c.emoji}</span>
              <span className="text-sm font-semibold">{c.label}</span>
            </button>
          ))}
        </div>

        <form
          onSubmit={search}
          className="mt-6 mx-auto max-w-3xl flex items-center bg-white border border-line rounded-full shadow-[0_6px_20px_rgba(0,0,0,0.08)] p-2 pl-7"
        >
          <label className="flex-1 min-w-0 cursor-text">
            <span className="block text-xs font-semibold">Where</span>
            <PlaceSearch
              onSelect={(p) => {
                setPicked(p);
                setNoMatch(false);
              }}
              onType={(t) => {
                setTyped(t);
                setPicked(null);
                setNoMatch(false);
              }}
              inputClassName="w-full bg-transparent text-sm outline-none placeholder:text-muted"
            />
          </label>

          <div className="hidden sm:block border-l border-line px-6">
            <span className="block text-xs font-semibold">When</span>
            <span className="block text-sm text-muted whitespace-nowrap">
              {night ? `Night of ${night}` : "Tonight"}
            </span>
          </div>

          <div className="relative hidden sm:block border-l border-line px-6">
            <button type="button" onClick={() => setWhoOpen(!whoOpen)} className="text-left">
              <span className="block text-xs font-semibold">Who</span>
              <span className="block text-sm text-muted whitespace-nowrap">
                {guests > 1 ? `${guests} guests` : "Add guests"}
              </span>
            </button>
            {whoOpen && (
              <div className="absolute right-0 top-full mt-4 w-72 bg-white rounded-3xl border border-line shadow-[0_8px_28px_rgba(0,0,0,0.15)] p-5 z-30">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold">Guests</p>
                    <p className="text-sm text-muted">How many people?</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={guests <= 1}
                      onClick={() => setGuests(guests - 1)}
                      className="w-8 h-8 rounded-full border border-gray-300 grid place-items-center disabled:opacity-30"
                    >
                      −
                    </button>
                    <span className="w-4 text-center">{guests}</span>
                    <button
                      type="button"
                      onClick={() => setGuests(Math.min(guests + 1, 16))}
                      className="w-8 h-8 rounded-full border border-gray-300 grid place-items-center"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            aria-label="Search"
            className="bg-clay hover:bg-clay-dark text-white rounded-full w-12 h-12 grid place-items-center shrink-0 transition"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
          </button>
        </form>
        {noMatch && (
          <p className="mt-3 text-center text-sm text-red-600">
            We couldn't find that place. Pick one from the suggestions.
          </p>
        )}
      </section>

      <div className="max-w-7xl mx-auto px-5 pb-6 w-full">
        {/* Tonight's deals */}
        <Row title="Tonight's deals 🌙">
          {shownDeals === null &&
            [1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className={`${CARD_WIDTH} animate-pulse`}>
                <div className="aspect-square rounded-2xl bg-gray-100" />
                <div className="mt-3 h-4 w-2/3 rounded bg-gray-100" />
              </div>
            ))}

          {shownDeals !== null && shownDeals.length === 0 && (
            <div className="w-full rounded-2xl border border-line p-8 text-center text-muted">
              No {category === "all" ? "rooms" : CATEGORIES.find((c) => c.value === category)?.label.toLowerCase()} posted for
              tonight yet. Owners post through the evening. Check back soon 🌙
            </div>
          )}

          {shownDeals?.slice(0, 18).map((d) => (
            <ListingCard key={d.id} data={toCard(d, ratings)} className={CARD_WIDTH} />
          ))}
        </Row>

        {/* One row per town that has rooms tonight */}
        {townGroups.map(([town, list]) => (
          <Row
            key={town}
            title={`Tonight in ${town}`}
            href={`/tonight/${slugify(town)}`}
          >
            {list.slice(0, 12).map((d) => (
              <ListingCard key={d.id} data={toCard(d, ratings)} className={CARD_WIDTH} />
            ))}
          </Row>
        ))}

        {/* Popular destinations */}
        <Row title="Popular destinations">
          {POPULAR.map((p) => {
            const [from, to] = STATE_COLORS[p.state] ?? ["#C98B6B", "#7A3E22"];
            return (
              <Link key={p.name} href={`/tonight/${slugify(p.name)}`} className={`${CARD_WIDTH} group`}>
                <div
                  className="aspect-square rounded-2xl grid place-items-center text-4xl font-bold text-white/90 transition group-hover:brightness-95"
                  style={{ backgroundImage: `linear-gradient(135deg, ${from}, ${to})` }}
                >
                  {p.name.charAt(0)}
                </div>
                <h3 className="mt-3 text-sm font-semibold">{p.name}</h3>
                <p className="text-sm text-muted">{p.state}</p>
              </Link>
            );
          })}
        </Row>

        {/* Owner CTA */}
        <section className="mt-14 rounded-3xl bg-clay-light p-8 sm:p-12 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Room still empty tonight?</h2>
            <p className="mt-2 text-muted">Something is better than nothing. Fill it at half price in 2 minutes.</p>
          </div>
          <Link
            href="/host"
            className="bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-6 py-3 text-center transition"
          >
            Post your room
          </Link>
        </section>
      </div>
    </main>
  );
}