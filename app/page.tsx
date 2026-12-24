"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { POPULAR, slugify, tagline } from "@/lib/places";
import { checkinPassed, nightDate } from "@/lib/night";
import { tonightStatuses } from "@/lib/tonightStatus";
import { getViewed } from "@/lib/local";
import { CATEGORIES, CATEGORY_EVENT } from "@/lib/categories";
import { fetchRatings, type Rating } from "@/lib/ratings";
import { openSearch } from "@/lib/search";
import ListingCard, { type ListingCardData } from "@/components/ListingCard";
import SearchBar from "@/components/SearchBar";
import PlaceIcon from "@/components/PlaceIcon";

type Prop = {
  id: string;
  name: string;
  property_type: string;
  town: string;
  normal_price: number;
  max_guests: number;
  photos: string[];
};

type Deal = {
  id: string;
  price: number;
  rooms_left: number;
  latest_checkin: string;
  properties: Prop;
};

const CARD =
  "w-[78%] sm:w-[calc((100%-24px)/2)] md:w-[calc((100%-48px)/3)] lg:w-[calc((100%-72px)/4)] xl:w-[calc((100%-120px)/6)] shrink-0 snap-start";

function dealCard(d: Deal, ratings: Map<string, Rating>): ListingCardData {
  const p = d.properties;
  return {
    offerId: d.id,
    propertyId: p.id,
    name: p.name,
    propertyType: p.property_type,
    town: p.town,
    photos: p.photos,
    normalPrice: p.normal_price,
    price: d.price,
    roomsLeft: d.rooms_left,
    maxGuests: p.max_guests,
    latestCheckin: d.latest_checkin,
    rating: ratings.get(p.id) ?? null,
  };
}

// Airbnb-style row: title (+ round arrow link) and ‹ › buttons, cards scroll sideways
function Row({ title, href, children }: { title: string; href?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const update = () => {
    const el = ref.current;
    if (!el) return;
    setAtStart(el.scrollLeft < 8);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 8);
  };
  useEffect(update, [children]);
  const scroll = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth, behavior: "smooth" });
  const btn =
    "w-8 h-8 rounded-full bg-gray-100 grid place-items-center text-lg leading-none hover:shadow-md transition disabled:opacity-30 disabled:hover:shadow-none";

  return (
    <section className="mt-10 sm:mt-12">
      <div className="flex items-center justify-between">
        {href ? (
          <Link href={href} className="group flex items-center gap-2">
            <h2 className="text-[22px] sm:text-2xl font-semibold tracking-tight">{title}</h2>
            <span className="w-8 h-8 rounded-full bg-gray-100 grid place-items-center group-hover:bg-gray-200">→</span>
          </Link>
        ) : (
          <h2 className="text-[22px] sm:text-2xl font-semibold tracking-tight">{title}</h2>
        )}
        <div className="hidden sm:flex gap-2">
          <button onClick={() => scroll(-1)} disabled={atStart} aria-label="Previous" className={btn}>‹</button>
          <button onClick={() => scroll(1)} disabled={atEnd} aria-label="Next" className={btn}>›</button>
        </div>
      </div>
      <div
        ref={ref}
        onScroll={update}
        className="mt-4 flex gap-6 overflow-x-auto snap-x snap-mandatory pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
    </section>
  );
}

const PROMOS = [
  {
    icon: "🏡",
    title: "Room still empty tonight? Fill it at half price",
    cta: "Become a host",
    href: "/host",
  },
  {
    icon: "🌙",
    title: "Arriving after midnight? It still counts as tonight",
    cta: "How it works",
    href: "/help#travellers",
  },
  {
    icon: "♡",
    title: "Save places you love and catch their next deal",
    cta: "See saved",
    href: "/saved",
  },
];

export default function Home() {
  const [category, setCategory] = useState("all");
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [viewed, setViewed] = useState<ListingCardData[]>([]);
  const [ratings, setRatings] = useState<Map<string, Rating>>(new Map());

  // Category tabs live in the header
  useEffect(() => {
    const on = (e: Event) => setCategory((e as CustomEvent<string>).detail ?? "all");
    window.addEventListener(CATEGORY_EVENT, on);
    return () => window.removeEventListener(CATEGORY_EVENT, on);
  }, []);

  useEffect(() => {
    const night = nightDate();
    const select =
      "id, price, rooms_left, latest_checkin, properties!inner(id, name, property_type, town, normal_price, max_guests, photos)";

    async function load() {
      const { data } = await supabase
        .from("tonight_offers")
        .select(select)
        .eq("offer_date", night)
        .gt("rooms_left", 0)
        .order("price")
        .limit(80);
      const list = ((data ?? []) as unknown as Deal[]).filter((d) => !checkinPassed(d.latest_checkin, night));
      setDeals(list);

      // Recently viewed places
      const ids = getViewed();
      let viewedProps: Prop[] = [];
      if (ids.length) {
        const { data: vp } = await supabase
          .from("properties")
          .select("id, name, property_type, town, normal_price, max_guests, photos")
          .in("id", ids)
          .eq("approved", true);
        viewedProps = ((vp ?? []) as Prop[]).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
      }

      const r = await fetchRatings(Array.from(new Set([...list.map((d) => d.properties.id), ...ids])));
      setRatings(r);

      // Tonight's live deals for the viewed places themselves (they may not be among the cheapest 80)
      const offerBy = new Map(list.map((d) => [d.properties.id, d]));
      const missing = viewedProps.filter((p) => !offerBy.has(p.id)).map((p) => p.id);
      if (missing.length) {
        const { data: vo } = await supabase
          .from("tonight_offers")
          .select(select)
          .eq("offer_date", night)
          .gt("rooms_left", 0)
          .in("property_id", missing);
        for (const d of (vo ?? []) as unknown as Deal[]) if (!checkinPassed(d.latest_checkin, night)) offerBy.set(d.properties.id, d);
      }
      const statuses = await tonightStatuses(viewedProps.filter((p) => !offerBy.has(p.id)).map((p) => p.id), night);
      setViewed(
        viewedProps.map((p) => {
          const d = offerBy.get(p.id);
          return d
            ? dealCard(d, r)
            : {
                propertyId: p.id,
                name: p.name,
                propertyType: p.property_type,
                town: p.town,
                photos: p.photos,
                normalPrice: p.normal_price,
                maxGuests: p.max_guests,
                rating: r.get(p.id) ?? null,
                tonightStatus: statuses.get(p.id) ?? null,
              };
        })
      );
    }
    load();
  }, []);

  const shown = deals?.filter((d) => category === "all" || d.properties.property_type === category) ?? null;

  // Towns with 2+ rooms tonight get their own row (max 4)
  const byTown = new Map<string, Deal[]>();
  shown?.forEach((d) => byTown.set(d.properties.town, [...(byTown.get(d.properties.town) ?? []), d]));
  const townRows = Array.from(byTown.entries())
    .filter(([, l]) => l.length >= 2)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 4);

  // A real photo for destination tiles when we have one
  const townPhoto = new Map<string, string>();
  deals?.forEach((d) => {
    if (d.properties.photos?.[0] && !townPhoto.has(d.properties.town)) townPhoto.set(d.properties.town, d.properties.photos[0]);
  });
  const tonightCount = new Map<string, number>();
  deals?.forEach((d) => tonightCount.set(d.properties.town, (tonightCount.get(d.properties.town) ?? 0) + 1));
  const destinations = [...POPULAR].sort((a, b) => (tonightCount.get(b.name) ?? 0) - (tonightCount.get(a.name) ?? 0));

  return (
    <main className="w-full">
      {/* Big search (desktop) */}
      <section className="hidden md:block border-b border-line pb-10 pt-2 px-10 bg-white">
        <SearchBar />
      </section>

      {/* Category tabs (phone) */}
      <div className="md:hidden flex gap-7 overflow-x-auto px-5 pt-3 border-b border-line [scrollbar-width:none]">
        {CATEGORIES.map((c) => (
          <button
            key={c.value}
            onClick={() => setCategory(c.value)}
            className={`flex flex-col items-center gap-1 pb-3 border-b-2 whitespace-nowrap ${
              category === c.value ? "border-ink text-ink" : "border-transparent text-muted"
            }`}
          >
            <span className="text-2xl">{c.emoji}</span>
            <span className="text-xs font-semibold">{c.label}</span>
          </button>
        ))}
      </div>

      <div className="max-w-[1760px] mx-auto px-5 sm:px-10 pb-6 w-full">
        {viewed.length > 0 && (
          <Row title="Recently viewed" href="/saved">
            {viewed.map((c) => (
              <ListingCard key={c.propertyId} data={c} className={CARD} />
            ))}
          </Row>
        )}

        <Row title={category === "all" ? "Tonight's deals 🌙" : `${CATEGORIES.find((c) => c.value === category)?.label} tonight`}>
          {shown === null &&
            [1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className={`${CARD} animate-pulse`}>
                <div className="aspect-square rounded-2xl bg-gray-100" />
                <div className="mt-3 h-4 w-2/3 rounded bg-gray-100" />
                <div className="mt-2 h-4 w-1/2 rounded bg-gray-100" />
              </div>
            ))}
          {shown !== null && shown.length === 0 && (
            <div className="w-full rounded-3xl bg-[#F7F7F7] p-10 text-center">
              <p className="text-4xl">🌙</p>
              <p className="mt-2 font-semibold">Nothing posted for tonight yet</p>
              <p className="mt-1 text-sm text-muted">Owners post empty rooms through the evening and night. Check back soon.</p>
              <button onClick={openSearch} className="mt-4 rounded-xl border border-ink px-5 py-2.5 text-sm font-semibold hover:bg-white">
                Search a place
              </button>
            </div>
          )}
          {shown?.slice(0, 18).map((d) => (
            <ListingCard key={d.id} data={dealCard(d, ratings)} className={CARD} />
          ))}
        </Row>

        <Row title="Destinations for you" href="/destinations">
          {destinations.map((p) => {
            const photo = townPhoto.get(p.name);
            const n = tonightCount.get(p.name) ?? 0;
            return (
              <Link
                key={p.name}
                href={`/tonight/${slugify(p.name)}`}
                className="group w-[40%] sm:w-[calc((100%-48px)/3)] md:w-[calc((100%-96px)/5)] xl:w-[calc((100%-216px)/10)] shrink-0 snap-start"
              >
                <div className="relative aspect-square rounded-2xl overflow-hidden">
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo} alt="" className="absolute inset-0 h-full w-full object-cover transition group-hover:scale-105" />
                  ) : (
                    <PlaceIcon place={p} fill />
                  )}
                </div>
                <h3 className="mt-2 text-[15px] font-semibold truncate">{p.name}</h3>
                <p className="text-sm text-muted truncate">{n > 0 ? `${n} room${n > 1 ? "s" : ""} tonight` : tagline(p)}</p>
              </Link>
            );
          })}
        </Row>

        {townRows.map(([town, list]) => (
          <Row key={town} title={`Tonight in ${town}`} href={`/tonight/${slugify(town)}`}>
            {list.slice(0, 12).map((d) => (
              <ListingCard key={d.id} data={dealCard(d, ratings)} className={CARD} />
            ))}
          </Row>
        ))}

        {/* Promo cards */}
        <section className="mt-12 grid gap-5 md:grid-cols-3">
          {PROMOS.map((p) => (
            <Link
              key={p.title}
              href={p.href}
              className="flex items-center gap-5 rounded-3xl border border-line p-6 shadow-[0_4px_16px_rgba(0,0,0,0.05)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.10)] transition"
            >
              <span className="w-20 h-20 shrink-0 rounded-2xl bg-clay-light grid place-items-center text-4xl">{p.icon}</span>
              <span>
                <span className="block text-lg font-semibold leading-snug">{p.title}</span>
                <span className="mt-3 inline-block rounded-full bg-gray-100 px-4 py-2 text-sm font-semibold">{p.cta}</span>
              </span>
            </Link>
          ))}
        </section>
      </div>
    </main>
  );
}
