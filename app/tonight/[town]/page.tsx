"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import ListingCard, { isGuestFavourite } from "@/components/ListingCard";
import { findPlace } from "@/lib/places";
import { checkinPassed, nightDate, stayDates } from "@/lib/night";
import { AMENITIES, discount, rupees } from "@/lib/listing";
import { fetchRatings, type Rating } from "@/lib/ratings";
import { openSearch } from "@/lib/search";
import { pinFor } from "@/lib/geo";
import MapLayout from "@/components/MapLayout";
import DealAlert from "@/components/DealAlert";
import { tonightStatuses, type TonightStatus } from "@/lib/tonightStatus";
import type { Pin } from "@/components/ResultsMap";

type Prop = {
  id: string;
  name: string;
  property_type: string;
  town: string;
  normal_price: number;
  max_guests: number;
  photos: string[];
  amenities: string[];
  lat?: number | null;
  lng?: number | null;
};

type Offer = {
  id: string;
  price: number;
  rooms_left: number;
  latest_checkin: string;
  properties: Prop;
};

const TYPES = [
  { value: "all", label: "Any type", emoji: "🌍" },
  { value: "room", label: "Room", emoji: "🛏️" },
  { value: "homestay", label: "Homestay", emoji: "🏡" },
  { value: "farmhouse", label: "Farmhouse", emoji: "🌾" },
  { value: "villa", label: "Villa", emoji: "🏰" },
];

const QUICK = ["wifi", "hot_water", "heater", "parking", "power_backup", "food", "pets", "late_checkin"];

const SORTS = [
  { value: "price", label: "Lowest price" },
  { value: "discount", label: "Biggest discount" },
  { value: "rating", label: "Top rated" },
];

export default function TonightPage() {
  const { town } = useParams<{ town: string }>();
  const params = useSearchParams();
  const guests = Number(params.get("guests")) || 1;
  const wantsPets = params.get("pets") === "1";

  const place = findPlace(town);
  const townName =
    place?.name ??
    town
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");

  const [night, setNight] = useState("");
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [statuses, setStatuses] = useState<Map<string, TonightStatus>>(new Map());
  const [others, setOthers] = useState<Prop[]>([]);
  const [ratings, setRatings] = useState<Map<string, Rating>>(new Map());
  // Category from the header (?type=villa); "all" otherwise
  const [type, setType] = useState(() => {
    const t = params.get("type") ?? "";
    return ["room", "homestay", "farmhouse", "villa"].includes(t) ? t : "all";
  });
  // Keep ?type= in the address in step with the filter, so a refresh shows the same results
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if ((q.get("type") ?? "all") === type) return;
    if (type === "all") q.delete("type");
    else q.set("type", type);
    const qs = q.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  }, [type]);
  const [maxPrice, setMaxPrice] = useState(0); // 0 = any
  const [amen, setAmen] = useState<string[]>(wantsPets ? ["pets"] : []);
  const [favOnly, setFavOnly] = useState(false);
  const [sort, setSort] = useState("price");
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    const n = nightDate();
    setNight(n);
    const fields = "id, name, property_type, town, normal_price, max_guests, photos, amenities, lat, lng";
    Promise.all([
      supabase
        .from("tonight_offers")
        .select(`id, price, rooms_left, latest_checkin, properties!inner(${fields})`)
        .eq("offer_date", n)
        .eq("properties.town", townName)
        .gte("properties.max_guests", guests)
        .gt("rooms_left", 0)
        .order("price"),
      supabase.from("properties").select(fields).eq("town", townName).eq("approved", true).gte("max_guests", guests).limit(40),
    ]).then(async ([o, p]) => {
      // Hide deals whose latest check-in time has already passed tonight
      const offerList = ((o.data ?? []) as unknown as Offer[]).filter((x) => !checkinPassed(x.latest_checkin, n));
      const propList = (p.data ?? []) as Prop[];
      setOffers(offerList);
      setOthers(propList);
      const live = new Set(offerList.map((x) => x.properties.id));
      setStatuses(await tonightStatuses(propList.filter((x) => !live.has(x.id)).map((x) => x.id), n));
      setRatings(await fetchRatings(propList.map((x) => x.id)));
    });
  }, [townName, guests]);

  const matches = (p: Prop, price: number) =>
    (type === "all" || p.property_type === type) &&
    (maxPrice === 0 || price <= maxPrice) &&
    amen.every((a) => (p.amenities ?? []).includes(a)) &&
    (!favOnly || isGuestFavourite(ratings.get(p.id)));

  const shown = useMemo(() => {
    if (!offers) return null;
    const list = offers.filter((o) => matches(o.properties, o.price));
    if (sort === "rating") {
      list.sort((a, b) => (ratings.get(b.properties.id)?.avg ?? 0) - (ratings.get(a.properties.id)?.avg ?? 0) || a.price - b.price);
    } else if (sort === "discount") {
      list.sort((a, b) => discount(b.price, b.properties.normal_price) - discount(a.price, a.properties.normal_price));
    } else {
      list.sort((a, b) => a.price - b.price);
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offers, type, maxPrice, amen, favOnly, sort, ratings]);

  const pins = useMemo<Pin[]>(() => {
    const out: Pin[] = [];
    for (const o of shown ?? []) {
      const at = pinFor(o.properties.id, o.properties.town, o.properties.lat, o.properties.lng);
      if (!at) continue;
      const off = discount(o.price, o.properties.normal_price);
      out.push({
        id: o.properties.id,
        lat: at[0],
        lng: at[1],
        label: rupees(o.price),
        href: `/book/${o.id}`,
        name: o.properties.name,
        sub: `Tonight${off > 0 ? ` · ${off}% off` : ""} · ${o.rooms_left} left`,
        photo: o.properties.photos?.[0] ?? null,
      });
    }
    return out;
  }, [shown]);

  const postedIds = new Set((offers ?? []).map((o) => o.properties.id));
  // Same category / guests / amenities as the search (price only applies to tonight's deals)
  const notTonight = others.filter(
    (p) =>
      !postedIds.has(p.id) &&
      (type === "all" || p.property_type === type) &&
      amen.every((a) => (p.amenities ?? []).includes(a))
  );
  const stay = night ? stayDates(night) : null;

  // Why nothing is bookable: filters, everything sold out, check-in closed, or nothing posted yet
  const empty = (() => {
    if (offers && offers.length > 0)
      return { title: "No places match your filters", text: "There are rooms tonight, just not with these filters. Try removing some." };
    const vals = [...statuses.values()];
    const sold = vals.filter((v) => v === "sold_out").length;
    const closed = vals.filter((v) => v === "closed").length;
    if (sold && !closed)
      return { title: `All rooms in ${townName} are sold out tonight`, text: "Every room posted tonight has been booked. Try a nearby place, or turn on 🔔 Alert me." };
    if (closed && !sold)
      return { title: `Tonight's check-in has closed in ${townName}`, text: "The places posted tonight have stopped taking late arrivals. Try a nearby place with a later check-in." };
    if (sold && closed)
      return { title: `No rooms available in ${townName} right now`, text: "Tonight's rooms are either booked or past their check-in time. Try a nearby place." };
    return { title: `No rooms posted in ${townName} yet tonight`, text: "Owners post empty rooms through the evening and night. Check again soon, or try a nearby place." };
  })();
  const filterCount = (type !== "all" ? 1 : 0) + (maxPrice ? 1 : 0) + amen.length + (favOnly ? 1 : 0);
  const priceCap = Math.max(1000, ...(offers ?? []).map((o) => o.price));
  const toggleAmen = (a: string) => setAmen(amen.includes(a) ? amen.filter((x) => x !== a) : [...amen, a]);
  const clearAll = () => {
    setType("all");
    setMaxPrice(0);
    setAmen([]);
    setFavOnly(false);
  };
  const chip = (on: boolean) =>
    `shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm transition ${
      on ? "border-ink bg-[#F7F7F7] font-semibold shadow-[inset_0_0_0_1px_#222]" : "border-gray-300 hover:border-ink"
    }`;

  return (
    <main className="w-full">
      {/* Filter bar */}
      <div className="sticky top-[72px] sm:top-[88px] z-20 bg-white border-b border-line">
        <div className="max-w-[1760px] mx-auto px-5 sm:px-10 py-3 flex items-center gap-3">
          <button onClick={() => setFiltersOpen(true)} className={`${chip(filterCount > 0)} flex items-center gap-2`}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
              <circle cx="16" cy="6" r="2" />
              <circle cx="10" cy="12" r="2" />
              <circle cx="18" cy="18" r="2" />
            </svg>
            Filters
            {filterCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-ink text-white text-[11px] grid place-items-center">{filterCount}</span>
            )}
          </button>
          <span className="h-8 w-px bg-line shrink-0" />
          <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button onClick={() => setFavOnly(!favOnly)} className={chip(favOnly)}>
              ⭐ Guest favourite
            </button>
            {QUICK.map((v) => {
              const a = AMENITIES.find((x) => x.value === v)!;
              return (
                <button key={v} onClick={() => toggleAmen(v)} className={chip(amen.includes(v))}>
                  {a.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="max-w-[1760px] mx-auto px-5 sm:px-10 py-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-tight">
              {shown === null
                ? `Finding rooms in ${townName}…`
                : `${shown.length} place${shown.length === 1 ? "" : "s"} tonight in ${townName}`}
            </h1>
            <p className="mt-1 text-sm text-muted">
              {place ? `${place.state} · ` : ""}
              {stay ? `Check in tonight ${stay.checkIn} · check out ${stay.checkOut}, 11 AM` : "Tonight"}
              {guests > 1 ? ` · ${guests} guests` : ""} · prices exclude the ₹49 booking fee
            </p>
          </div>
          <div className="flex items-center gap-3">
          <DealAlert town={townName} />
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted">Sort by</span>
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
        </div>

        {/* Loading */}
        {shown === null && (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-10">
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
          <div className="mt-6 rounded-3xl bg-[#F7F7F7] p-10 text-center">
            <div className="text-4xl">🌙</div>
            <h2 className="mt-3 text-xl font-semibold">{empty.title}</h2>
            <p className="mt-1 text-muted">{empty.text}</p>
            {offers && offers.length > 0 ? (
              <button onClick={clearAll} className="mt-5 rounded-xl border border-ink px-5 py-3 font-semibold hover:bg-white">
                Remove all filters
              </button>
            ) : (
              <button onClick={openSearch} className="mt-5 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition">
                Search another place
              </button>
            )}
          </div>
        )}

        <MapLayout pins={pins}>
          {(hover) => (
            <>
        {/* Results */}
        {shown !== null && shown.length > 0 && (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-10">
            {shown.map((o) => (
              <div key={o.id} onMouseEnter={() => hover(o.properties.id)} onMouseLeave={() => hover(null)}>
              <ListingCard
                data={{
                  offerId: o.id,
                  propertyId: o.properties.id,
                  name: o.properties.name,
                  propertyType: o.properties.property_type,
                  town: o.properties.town,
                  photos: o.properties.photos,
                  normalPrice: o.properties.normal_price,
                  price: o.price,
                  roomsLeft: o.rooms_left,
                  maxGuests: o.properties.max_guests,
                  latestCheckin: o.latest_checkin,
                  rating: ratings.get(o.properties.id) ?? null,
                  guests,
                }}
              />
              </div>
            ))}
          </div>
        )}

        {/* Places not posted tonight */}
        {notTonight.length > 0 && (
          <section className="mt-16 border-t border-line pt-10">
            <h2 className="text-2xl font-semibold tracking-tight">More places in {townName}</h2>
            <p className="mt-1 text-sm text-muted">Not bookable tonight (not posted, sold out or check-in closed). Save them with ♡ to catch their next deal.</p>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-10">
              {notTonight.map((p) => (
                <ListingCard
                  key={p.id}
                  data={{
                    propertyId: p.id,
                    name: p.name,
                    propertyType: p.property_type,
                    town: p.town,
                    photos: p.photos,
                    normalPrice: p.normal_price,
                    maxGuests: p.max_guests,
                    rating: ratings.get(p.id) ?? null,
                    guests,
                    tonightStatus: statuses.get(p.id) ?? null,
                  }}
                />
              ))}
            </div>
          </section>
        )}

            </>
          )}
        </MapLayout>

        <p className="mt-12 text-center text-sm">
          <Link href="/" className="font-semibold underline">
            ← Explore other places
          </Link>
        </p>
      </div>

      {/* Filters modal */}
      {filtersOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 grid place-items-end sm:place-items-center" onClick={() => setFiltersOpen(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-[700px] max-h-[92vh] bg-white rounded-t-3xl sm:rounded-3xl flex flex-col"
          >
            <div className="relative border-b border-line px-6 py-4 text-center font-semibold">
              <button onClick={() => setFiltersOpen(false)} aria-label="Close" className="absolute left-4 top-3 w-8 h-8 rounded-full hover:bg-gray-100 text-xl">
                ×
              </button>
              Filters
            </div>
            <div className="overflow-y-auto px-6 py-6 space-y-8">
              <section>
                <h3 className="text-xl font-semibold">Type of place</h3>
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {TYPES.map((t) => (
                    <button
                      key={t.value}
                      onClick={() => setType(t.value)}
                      className={`rounded-2xl border p-4 text-left transition ${
                        type === t.value ? "border-ink border-2 bg-[#F7F7F7]" : "border-gray-300 hover:border-ink"
                      }`}
                    >
                      <span className="block text-2xl">{t.emoji}</span>
                      <span className="mt-2 block text-sm font-semibold">{t.label}</span>
                    </button>
                  ))}
                </div>
              </section>
              <section className="border-t border-line pt-8">
                <h3 className="text-xl font-semibold">Tonight&apos;s price</h3>
                <p className="text-sm text-muted">{maxPrice ? `Up to ${rupees(maxPrice)}` : "Any price"}</p>
                <input
                  type="range"
                  min={300}
                  max={priceCap}
                  step={100}
                  value={maxPrice || priceCap}
                  onChange={(e) => setMaxPrice(Number(e.target.value) >= priceCap ? 0 : Number(e.target.value))}
                  className="mt-4 w-full accent-[#A65A35]"
                />
                <div className="flex justify-between text-xs text-muted">
                  <span>₹300</span>
                  <span>{rupees(priceCap)}+</span>
                </div>
              </section>
              <section className="border-t border-line pt-8">
                <h3 className="text-xl font-semibold">Amenities</h3>
                <div className="mt-4 flex flex-wrap gap-2">
                  {AMENITIES.map((a) => (
                    <button key={a.value} onClick={() => toggleAmen(a.value)} className={chip(amen.includes(a.value))}>
                      {a.icon} {a.label}
                    </button>
                  ))}
                </div>
              </section>
              <section className="border-t border-line pt-8">
                <label className="flex items-center justify-between gap-4 cursor-pointer">
                  <span>
                    <span className="block text-xl font-semibold">Guest favourites only</span>
                    <span className="block text-sm text-muted">Rated 4.8+ by at least 3 guests</span>
                  </span>
                  <input type="checkbox" checked={favOnly} onChange={(e) => setFavOnly(e.target.checked)} className="w-6 h-6 accent-[#A65A35]" />
                </label>
              </section>
            </div>
            <div className="border-t border-line px-6 py-4 flex items-center justify-between">
              <button onClick={clearAll} className="font-semibold underline">
                Clear all
              </button>
              <button
                onClick={() => setFiltersOpen(false)}
                className="bg-ink hover:bg-black text-white font-semibold rounded-xl px-6 py-3"
              >
                Show {shown?.length ?? 0} place{shown?.length === 1 ? "" : "s"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
