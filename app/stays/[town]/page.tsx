"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import ListingCard, { isGuestFavourite } from "@/components/ListingCard";
import { findPlace, slugify } from "@/lib/places";
import { fmtRange, isDay, nightsBetween } from "@/lib/dates";
import { todayDate } from "@/lib/night";
import { AMENITIES } from "@/lib/listing";
import { fetchRatings, type Rating } from "@/lib/ratings";
import { openSearch } from "@/lib/search";
import { pinFor } from "@/lib/geo";
import { rupees } from "@/lib/listing";
import MapLayout from "@/components/MapLayout";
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

const TYPES = [
  { value: "all", label: "Any type" },
  { value: "room", label: "🛏️ Rooms" },
  { value: "homestay", label: "🏡 Homestays" },
  { value: "farmhouse", label: "🌾 Farmhouses" },
  { value: "villa", label: "🏰 Villas" },
];
const QUICK = ["wifi", "hot_water", "heater", "parking", "kitchen", "food", "pets"];

// Search results for planned trips (future dates, usual prices)
export default function StaysPage() {
  const { town } = useParams<{ town: string }>();
  const params = useSearchParams();
  const checkinRaw = params.get("checkin");
  const checkoutRaw = params.get("checkout");
  const guests = Number(params.get("guests")) || 1;
  const wantsPets = params.get("pets") === "1";

  const place = findPlace(town);
  const townName = place?.name ?? town.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  const checkin = checkinRaw ?? "";
  const checkout = checkoutRaw ?? "";
  const datesOk = isDay(checkin) && isDay(checkout) && checkout > checkin;
  const nights = datesOk ? nightsBetween(checkin, checkout) : 0;

  const [props, setProps] = useState<Prop[] | null>(null);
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
  const [amen, setAmen] = useState<string[]>(wantsPets ? ["pets"] : []);
  const [favOnly, setFavOnly] = useState(false);
  const [sort, setSort] = useState("price");
  const [pastDates, setPastDates] = useState(false);

  useEffect(() => {
    if (!datesOk) {
      setProps([]);
      return;
    }
    if (checkin < todayDate()) {
      setPastDates(true);
      setProps([]);
      return;
    }
    supabase
      .rpc("available_places", { p_town: townName, p_in: checkin, p_out: checkout, p_guests: guests })
      .then(async ({ data }) => {
        const ids = ((data ?? []) as string[]).map(String);
        if (ids.length === 0) {
          setProps([]);
          return;
        }
        const { data: rows } = await supabase
          .from("properties")
          .select("id, name, property_type, town, normal_price, max_guests, photos, amenities, lat, lng")
          .in("id", ids);
        const list = (rows ?? []) as Prop[];
        setProps(list);
        setRatings(await fetchRatings(list.map((p) => p.id)));
      });
  }, [townName, checkin, checkout, guests, datesOk]);

  const shown = useMemo(() => {
    if (!props) return null;
    const list = props.filter(
      (p) =>
        (type === "all" || p.property_type === type) &&
        amen.every((a) => (p.amenities ?? []).includes(a)) &&
        (!favOnly || isGuestFavourite(ratings.get(p.id)))
    );
    if (sort === "rating") list.sort((a, b) => (ratings.get(b.id)?.avg ?? 0) - (ratings.get(a.id)?.avg ?? 0));
    else list.sort((a, b) => a.normal_price - b.normal_price);
    return list;
  }, [props, type, amen, favOnly, sort, ratings]);

  const pins = useMemo<Pin[]>(() => {
    const out: Pin[] = [];
    for (const p of shown ?? []) {
      const at = pinFor(p.id, p.town, p.lat, p.lng);
      if (!at) continue;
      out.push({
        id: p.id,
        lat: at[0],
        lng: at[1],
        label: rupees(p.normal_price * nights),
        href: `/stay/${p.id}?checkin=${checkin}&checkout=${checkout}${guests > 1 ? `&guests=${guests}` : ""}`,
        name: p.name,
        sub: `${nights} night${nights > 1 ? "s" : ""} · ${fmtRange(checkin, checkout)}`,
        photo: p.photos?.[0] ?? null,
      });
    }
    return out;
  }, [shown, nights, checkin, checkout, guests]);

  const chip = (on: boolean) =>
    `shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm transition ${
      on ? "border-ink bg-[#F7F7F7] font-semibold shadow-[inset_0_0_0_1px_#222]" : "border-gray-300 hover:border-ink"
    }`;

  if (!datesOk || pastDates) {
    return (
      <main className="max-w-xl mx-auto px-5 py-16 w-full text-center">
        <div className="text-4xl">📅</div>
        <h1 className="mt-3 text-2xl font-bold">{pastDates ? "Those dates have passed" : "Pick your dates"}</h1>
        <p className="mt-1 text-muted">Choose a check-in and checkout date to see places in {townName}.</p>
        <button onClick={openSearch} className="mt-6 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition">
          Choose dates
        </button>
      </main>
    );
  }

  return (
    <main className="w-full">
      <div className="sticky top-[72px] sm:top-[88px] z-20 bg-white border-b border-line">
        <div className="max-w-[1760px] mx-auto px-5 sm:px-10 py-3 flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {TYPES.map((t) => (
            <button key={t.value} onClick={() => setType(t.value)} className={chip(type === t.value)}>
              {t.label}
            </button>
          ))}
          <span className="h-8 w-px bg-line shrink-0" />
          <button onClick={() => setFavOnly(!favOnly)} className={chip(favOnly)}>
            ⭐ Guest favourite
          </button>
          {QUICK.map((v) => (
            <button key={v} onClick={() => setAmen(amen.includes(v) ? amen.filter((x) => x !== v) : [...amen, v])} className={chip(amen.includes(v))}>
              {AMENITIES.find((a) => a.value === v)?.label}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-[1760px] mx-auto px-5 sm:px-10 py-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-tight">
              {shown === null ? `Finding places in ${townName}…` : `${shown.length} place${shown.length === 1 ? "" : "s"} in ${townName}`}
            </h1>
            <p className="mt-1 text-sm text-muted">
              {fmtRange(checkin, checkout)} · {nights} night{nights > 1 ? "s" : ""}
              {guests > 1 ? ` · ${guests} guests` : ""} · request to book, pay online
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted">Sort by</span>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="rounded-full border border-gray-300 px-3 py-2 font-semibold bg-white">
              <option value="price">Lowest price</option>
              <option value="rating">Top rated</option>
            </select>
          </label>
        </div>

        <div className="mt-4 rounded-2xl bg-clay-light px-5 py-3 text-sm flex flex-wrap items-center justify-between gap-2">
          <span>
            🌙 Arriving <span className="font-semibold">tonight</span> instead? Tonight&apos;s empty rooms are up to half price.
          </span>
          <Link href={`/tonight/${slugify(townName)}`} className="font-semibold underline">
            See tonight&apos;s deals in {townName}
          </Link>
        </div>

        {shown === null && (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-10">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-square rounded-2xl bg-gray-100" />
                <div className="mt-3 h-4 w-2/3 rounded bg-gray-100" />
              </div>
            ))}
          </div>
        )}

        {shown !== null && shown.length === 0 && (
          <div className="mt-6 rounded-3xl bg-[#F7F7F7] p-10 text-center">
            <div className="text-4xl">🏡</div>
            <h2 className="mt-3 text-xl font-semibold">No places free for these dates</h2>
            <p className="mt-1 text-muted">
              {props && props.length > 0 ? "Try removing some filters." : "Try different dates or a nearby place."}
            </p>
            <button onClick={openSearch} className="mt-5 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition">
              Change search
            </button>
          </div>
        )}

        {shown !== null && shown.length > 0 && (
          <MapLayout pins={pins}>
            {(hover) => (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-10">
            {shown.map((p) => (
              <div key={p.id} onMouseEnter={() => hover(p.id)} onMouseLeave={() => hover(null)}>
              <ListingCard
                data={{
                  propertyId: p.id,
                  name: p.name,
                  propertyType: p.property_type,
                  town: p.town,
                  photos: p.photos,
                  normalPrice: p.normal_price,
                  maxGuests: p.max_guests,
                  rating: ratings.get(p.id) ?? null,
                  stay: { checkin, checkout, nights, guests },
                }}
              />
              </div>
            ))}
          </div>
            )}
          </MapLayout>
        )}
      </div>
    </main>
  );
}
