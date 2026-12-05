"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { nightDate, stayDates } from "@/lib/night";
import { slugify } from "@/lib/places";
import { discount, rupees } from "@/lib/listing";
import { PROPERTY_FIELDS, type FullProperty } from "@/lib/property";
import ListingView from "@/components/ListingView";
import StayBooking from "@/components/StayBooking";

type Offer = { id: string; price: number; rooms_left: number; latest_checkin: string };

// A place's own page, even on nights it isn't posted
export default function StayPage() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const [p, setP] = useState<FullProperty | null | undefined>(undefined);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [night, setNight] = useState("");

  useEffect(() => {
    const n = nightDate();
    setNight(n);
    supabase
      .from("properties")
      .select(PROPERTY_FIELDS)
      .eq("id", id)
      .eq("approved", true)
      .maybeSingle()
      .then(({ data }) => setP((data as FullProperty) ?? null));
    supabase
      .from("tonight_offers")
      .select("id, price, rooms_left, latest_checkin")
      .eq("property_id", id)
      .eq("offer_date", n)
      .gt("rooms_left", 0)
      .limit(1)
      .then(({ data }) => setOffer((data?.[0] as Offer) ?? null));
  }, [id]);

  if (p === undefined) {
    return (
      <main className="max-w-[1120px] mx-auto px-5 sm:px-10 py-8 w-full animate-pulse">
        <div className="h-8 w-72 rounded bg-gray-100" />
        <div className="mt-6 aspect-[16/7] rounded-3xl bg-gray-100" />
      </main>
    );
  }

  if (p === null) {
    return (
      <main className="max-w-xl mx-auto px-5 py-16 w-full text-center">
        <div className="text-4xl">🔍</div>
        <h1 className="mt-3 text-2xl font-bold">Place not found</h1>
        <p className="mt-1 text-muted">It may have been removed by the owner.</p>
        <Link href="/" className="inline-block mt-6 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition">
          Find a room
        </Link>
      </main>
    );
  }

  const off = offer ? discount(offer.price, p.normal_price) : 0;

  const bookingBox = (
    <StayBooking
      propertyId={p.id}
      nightlyPrice={p.normal_price}
      maxGuests={p.max_guests}
      initial={{
        checkin: params.get("checkin"),
        checkout: params.get("checkout"),
        guests: Number(params.get("guests")) || 1,
      }}
      tonightDeal={offer ? { offerId: offer.id, price: offer.price, latestCheckin: offer.latest_checkin } : null}
    />
  );

  return (
    <ListingView
      p={p}
      badge={offer && off > 0 ? `${off}% off tonight` : null}
      latestCheckin={offer?.latest_checkin ?? null}
      bookingBox={bookingBox}
    />
  );
}
