"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { nightDate, stayDates } from "@/lib/night";
import { slugify } from "@/lib/places";
import { discount, rupees, typeStyle } from "@/lib/listing";
import PhotoGallery from "@/components/PhotoGallery";
import HeartButton from "@/components/HeartButton";
import ShareButton from "@/components/ShareButton";
import PlaceExtras from "@/components/PlaceExtras";

type Property = {
  id: string;
  name: string;
  property_type: string;
  town: string;
  address: string;
  normal_price: number;
  max_guests: number;
  photos: string[];
  description: string;
  amenities: string[];
};

type Offer = { id: string; price: number; rooms_left: number; latest_checkin: string };

// A property's own page (like an Airbnb listing), even when it isn't posted tonight
export default function StayPage() {
  const { id } = useParams<{ id: string }>();
  const [p, setP] = useState<Property | null | undefined>(undefined);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [night, setNight] = useState("");

  useEffect(() => {
    const n = nightDate();
    setNight(n);
    supabase
      .from("properties")
      .select("id, name, property_type, town, address, normal_price, max_guests, photos, description, amenities")
      .eq("id", id)
      .eq("approved", true)
      .maybeSingle()
      .then(({ data }) => setP((data as Property) ?? null));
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
      <main className="max-w-5xl mx-auto px-5 py-8 w-full animate-pulse">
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
        <Link
          href="/"
          className="inline-block mt-6 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition"
        >
          Find a room
        </Link>
      </main>
    );
  }

  const s = typeStyle(p.property_type);
  const stay = night ? stayDates(night) : null;
  const off = offer ? discount(offer.price, p.normal_price) : 0;

  return (
    <main className="max-w-5xl mx-auto px-5 py-8 w-full">
      <Link href={`/tonight/${slugify(p.town)}`} className="text-sm text-muted hover:text-ink">
        ← {p.town}
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{p.name}</h1>
          <p className="mt-1 text-muted">
            {s.label} · {p.town}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <ShareButton title={`${p.name} · ${s.label} in ${p.town}`} />
          <span className="rounded-lg px-2 py-1.5 hover:bg-gray-100">
            <HeartButton propertyId={p.id} withLabel />
          </span>
        </div>
      </div>

      <PhotoGallery
        photos={p.photos ?? []}
        name={p.name}
        propertyType={p.property_type}
        badge={offer && off > 0 ? `${off}% off tonight` : null}
      />

      <div className="mt-8 grid md:grid-cols-[1fr_360px] gap-10 items-start">
        <div>
          <h2 className="text-xl font-semibold">
            {s.label} for up to {p.max_guests} guests
          </h2>
          <p className="mt-1 text-muted">📍 {p.address}</p>
          <div className="mt-6 border-t border-line pt-6 space-y-5">
            <div className="flex gap-4">
              <span className="text-2xl">🌙</span>
              <div>
                <h3 className="font-semibold">Made for late arrivals</h3>
                <p className="text-sm text-muted">When this owner has a room empty tonight, it&apos;s posted here at a big discount.</p>
              </div>
            </div>
            <div className="flex gap-4">
              <span className="text-2xl">💵</span>
              <div>
                <h3 className="font-semibold">Pay at the property</h3>
                <p className="text-sm text-muted">No online payment. Pay the owner when you arrive.</p>
              </div>
            </div>
            <div className="flex gap-4">
              <span className="text-2xl">♡</span>
              <div>
                <h3 className="font-semibold">Save it for later</h3>
                <p className="text-sm text-muted">Tap Save to find it quickly in your Saved list.</p>
              </div>
            </div>
          </div>
          <PlaceExtras propertyId={p.id} description={p.description} amenities={p.amenities} />
        </div>

        <div className="md:sticky md:top-24 rounded-3xl border border-line shadow-[0_6px_20px_rgba(0,0,0,0.10)] p-6">
          {offer ? (
            <>
              <p>
                <span className="text-2xl font-bold">{rupees(offer.price)}</span>{" "}
                <span className="text-muted line-through">{rupees(p.normal_price)}</span>{" "}
                <span className="text-muted">night</span>
              </p>
              {stay && (
                <div className="mt-4 rounded-xl bg-clay-light px-4 py-3 text-sm">
                  <p>
                    <span className="font-semibold">Available tonight</span> · night of {stay.checkIn}
                  </p>
                  <p className="text-muted">Check in until {offer.latest_checkin} · check out 11 AM</p>
                </div>
              )}
              <Link
                href={`/book/${offer.id}`}
                className="mt-4 block text-center w-full bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl py-3.5 transition"
              >
                Book for tonight
              </Link>
            </>
          ) : (
            <>
              <p>
                <span className="text-2xl font-bold">{rupees(p.normal_price)}</span>{" "}
                <span className="text-muted">usual price / night</span>
              </p>
              <div className="mt-4 rounded-xl bg-gray-50 px-4 py-3 text-sm">
                <p className="font-semibold">Not posted for tonight</p>
                <p className="text-muted">Owners post empty rooms in the evening. Save it and check back.</p>
              </div>
              <Link
                href={`/tonight/${slugify(p.town)}`}
                className="mt-4 block text-center w-full border border-ink font-semibold rounded-xl py-3.5 hover:bg-gray-50 transition"
              >
                See tonight&apos;s rooms in {p.town}
              </Link>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
