"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { SAVED_EVENT, getSaved } from "@/lib/local";
import { tonightStatuses } from "@/lib/tonightStatus";
import { checkinPassed, nightDate } from "@/lib/night";
import ListingCard, { type ListingCardData } from "@/components/ListingCard";
import { fetchRatings } from "@/lib/ratings";

type Property = {
  id: string;
  name: string;
  property_type: string;
  town: string;
  normal_price: number;
  max_guests: number;
  photos: string[];
};

type Offer = { id: string; property_id: string; price: number; rooms_left: number; latest_checkin: string };

export default function SavedPage() {
  const [cards, setCards] = useState<ListingCardData[] | null>(null);

  useEffect(() => {
    async function load() {
      const ids = getSaved();
      if (ids.length === 0) {
        setCards([]);
        return;
      }
      const night = nightDate();
      const [{ data: props }, { data: offers }, ratings, statuses] = await Promise.all([
        supabase
          .from("properties")
          .select("id, name, property_type, town, normal_price, max_guests, photos")
          .in("id", ids)
          .eq("approved", true),
        supabase
          .from("tonight_offers")
          .select("id, property_id, price, rooms_left, latest_checkin")
          .in("property_id", ids)
          .eq("offer_date", night)
          .gt("rooms_left", 0),
        fetchRatings(ids),
        tonightStatuses(ids, night),
      ]);
      const offerBy = new Map<string, Offer>();
      ((offers ?? []) as Offer[]).forEach((o) => {
        if (!checkinPassed(o.latest_checkin, night)) offerBy.set(o.property_id, o);
      });
      const list = ((props ?? []) as Property[])
        .map((p): ListingCardData => {
          const o = offerBy.get(p.id);
          return {
            offerId: o?.id ?? null,
            propertyId: p.id,
            name: p.name,
            propertyType: p.property_type,
            town: p.town,
            photos: p.photos,
            normalPrice: p.normal_price,
            price: o?.price ?? null,
            roomsLeft: o?.rooms_left ?? null,
            maxGuests: p.max_guests,
            latestCheckin: o?.latest_checkin ?? null,
            rating: ratings.get(p.id) ?? null,
            tonightStatus: o ? null : (statuses.get(p.id) ?? null),
          };
        })
        // Available tonight first, then in the order they were saved
        .sort((a, b) => Number(!!b.offerId) - Number(!!a.offerId) || ids.indexOf(a.propertyId) - ids.indexOf(b.propertyId));
      setCards(list);
    }
    load();
    window.addEventListener(SAVED_EVENT, load);
    return () => window.removeEventListener(SAVED_EVENT, load);
  }, []);

  const tonight = cards?.filter((c) => c.offerId).length ?? 0;

  return (
    <main className="max-w-7xl mx-auto px-5 py-8 w-full">
      <h1 className="text-3xl font-bold tracking-tight">Saved</h1>
      <p className="mt-1 text-muted">
        {cards === null
          ? "Loading…"
          : cards.length === 0
            ? "Tap ♡ on any place to save it here."
            : `${cards.length} saved · ${tonight} available tonight`}
      </p>

      {cards === null && (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="aspect-square rounded-2xl bg-gray-100 animate-pulse" />
          ))}
        </div>
      )}

      {cards !== null && cards.length === 0 && (
        <div className="mt-8 rounded-3xl border border-line p-10 text-center">
          <div className="text-4xl">♡</div>
          <h2 className="mt-3 text-xl font-semibold">No saved places yet</h2>
          <p className="mt-1 text-muted">
            Save places you like. When their owner posts a room for tonight, you&apos;ll see the deal here first.
          </p>
          <Link
            href="/"
            className="inline-block mt-5 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition"
          >
            Start exploring
          </Link>
        </div>
      )}

      {cards !== null && cards.length > 0 && (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-8">
          {cards.map((c) => (
            <ListingCard key={c.propertyId} data={c} />
          ))}
        </div>
      )}

      <p className="mt-10 text-xs text-muted">Saved places are kept on this device and browser.</p>
    </main>
  );
}
