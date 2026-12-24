"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import PhotoGallery from "@/components/PhotoGallery";
import HeartButton from "@/components/HeartButton";
import ShareButton from "@/components/ShareButton";
import PlaceExtras from "@/components/PlaceExtras";
import { isGuestFavourite } from "@/components/ListingCard";
import { findPlace, slugify } from "@/lib/places";
import { isWholePlace, typeStyle } from "@/lib/listing";
import { fetchRatings, type Rating } from "@/lib/ratings";
import { addViewed } from "@/lib/local";
import type { FullProperty } from "@/lib/property";
import { supabase } from "@/lib/supabase";
import { lastSearch } from "@/lib/filterUrl";

// Airbnb-style listing page body. The booking box is passed in from the page.
export default function ListingView({
  p,
  badge,
  latestCheckin,
  bookingBox,
}: {
  p: FullProperty;
  badge?: string | null;
  latestCheckin?: string | null;
  bookingBox: React.ReactNode;
}) {
  const [rating, setRating] = useState<Rating | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const router = useRouter();
  const s = typeStyle(p.property_type);
  const state = findPlace(slugify(p.town))?.state;
  const whole = isWholePlace(p.property_type);
  const fav = isGuestFavourite(rating);
  const mapQuery =
    typeof p.lat === "number" && typeof p.lng === "number"
      ? `${p.lat},${p.lng}`
      : encodeURIComponent(`${p.address}, ${p.town}${state ? `, ${state}` : ""}, India`);

  useEffect(() => {
    addViewed(p.id);
    fetchRatings([p.id]).then((m) => setRating(m.get(p.id) ?? null));
    supabase
      .from("review_summaries")
      .select("summary")
      .eq("property_id", p.id)
      .maybeSingle()
      .then(({ data }) => setSummary((data?.summary as string) ?? null));
  }, [p.id]);

  return (
    <main className="max-w-[1120px] mx-auto px-5 sm:px-10 py-6 w-full">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[26px] font-semibold tracking-tight">{p.name}</h1>
        <div className="flex items-center gap-1">
          <ShareButton title={`${p.name} · ${s.label} in ${p.town}`} />
          <span className="rounded-lg px-2 py-1.5 hover:bg-gray-100">
            <HeartButton propertyId={p.id} withLabel />
          </span>
        </div>
      </div>

      <PhotoGallery photos={p.photos ?? []} name={p.name} propertyType={p.property_type} badge={badge} />

      <div className="mt-8 grid md:grid-cols-[1fr_380px] gap-12 lg:gap-24 items-start">
        <div className="min-w-0">
          <h2 className="text-[22px] font-semibold">
            {whole ? "Entire" : ""} {s.label.toLowerCase()} in {p.town}
            {state ? `, ${state}` : ""}
          </h2>
          <p className="mt-1 text-muted">
            Up to {p.max_guests} guest{p.max_guests > 1 ? "s" : ""} · {whole ? "Whole place to yourself" : "Private room"}
          </p>

          {fav ? (
            <div className="mt-6 rounded-2xl border border-line p-5 flex items-center gap-5">
              <span className="text-3xl">🏆</span>
              <div className="flex-1">
                <p className="font-semibold">Guest favourite</p>
                <p className="text-sm text-muted">One of the most loved places on FillMyRoom</p>
              </div>
              <div className="text-center border-l border-line pl-5">
                <p className="text-xl font-semibold">{rating!.avg.toFixed(2)}</p>
                <p className="text-xs">★★★★★</p>
              </div>
              <div className="text-center border-l border-line pl-5">
                <p className="text-xl font-semibold">{rating!.count}</p>
                <p className="text-xs underline">Reviews</p>
              </div>
            </div>
          ) : (
            <p className="mt-3 font-semibold">
              {rating && rating.count > 0 ? `★ ${rating.avg.toFixed(2)} · ${rating.count} review${rating.count > 1 ? "s" : ""}` : "★ New"}
            </p>
          )}

          {summary && (
            <div className="mt-4 rounded-2xl bg-clay-light/50 px-4 py-3">
              <p className="text-xs font-semibold text-clay">✨ What guests say · AI summary of reviews</p>
              <p className="mt-1 text-sm">{summary}</p>
            </div>
          )}

          <div className="mt-6 border-t border-line pt-6 flex items-center gap-4">
            <span className="w-12 h-12 rounded-full bg-clay text-white grid place-items-center text-lg font-bold">
              {p.name.charAt(0).toUpperCase()}
            </span>
            <div>
              <p className="font-semibold">Hosted by the owner of {p.name}</p>
              <p className="text-sm text-muted">Owner confirms your request by phone</p>
            </div>
          </div>

          <div className="mt-6 border-t border-line pt-6 space-y-6">
            <div className="flex gap-5">
              <span className="text-2xl w-7 text-center">🌙</span>
              <div>
                <h3 className="font-semibold">{latestCheckin ? `Check in until ${latestCheckin}` : "Late check-in friendly"}</h3>
                <p className="text-sm text-muted">Made for travellers arriving late, even after midnight.</p>
              </div>
            </div>
            <div className="flex gap-5">
              <span className="text-2xl w-7 text-center">🔒</span>
              <div>
                <h3 className="font-semibold">Pay securely online</h3>
                <p className="text-sm text-muted">UPI, card or netbanking. Full refund if the owner can&apos;t take you.</p>
              </div>
            </div>
            <div className="flex gap-5">
              <span className="text-2xl w-7 text-center">🧳</span>
              <div>
                <h3 className="font-semibold">Free cancellation before the host confirms</h3>
                <p className="text-sm text-muted">After the host confirms, the room price is refunded and the ₹49 booking fee is kept.</p>
              </div>
            </div>
          </div>

          <PlaceExtras propertyId={p.id} description={p.description} amenities={p.amenities} />

          {/* Location */}
          <section className="mt-6 border-t border-line pt-6">
            <h3 className="text-lg font-semibold">Where you&apos;ll be</h3>
            <p className="mt-1 text-muted">
              {p.address}, {p.town}
              {state ? `, ${state}` : ""}
            </p>
            <div className="mt-4 aspect-[16/9] rounded-2xl overflow-hidden bg-gray-100">
              <iframe
                title={`Map of ${p.town}`}
                src={`https://www.google.com/maps?q=${mapQuery}&output=embed`}
                className="w-full h-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-block text-sm font-semibold underline"
            >
              Open in Google Maps
            </a>
          </section>

          {/* Things to know */}
          <section className="mt-6 border-t border-line pt-6">
            <h3 className="text-lg font-semibold">Things to know</h3>
            <div className="mt-4 grid sm:grid-cols-3 gap-6 text-sm">
              <div>
                <p className="font-semibold">House rules</p>
                <ul className="mt-2 space-y-1.5 text-ink/85">
                  <li>{latestCheckin ? `Check-in until ${latestCheckin}` : "Late check-in"}</li>
                  <li>Checkout before 11 AM</li>
                  <li>{p.max_guests} guest{p.max_guests > 1 ? "s" : ""} maximum</li>
                </ul>
              </div>
              <div>
                <p className="font-semibold">Safety</p>
                <ul className="mt-2 space-y-1.5 text-ink/85">
                  <li>Carry a valid photo ID</li>
                  <li>Share your booking page with family</li>
                  <li>Call the owner 30 min before arriving</li>
                </ul>
              </div>
              <div>
                <p className="font-semibold">Cancellation</p>
                <ul className="mt-2 space-y-1.5 text-ink/85">
                  <li>Full refund if you cancel before the host confirms</li>
                  <li>After the host confirms: room price refunded, ₹49 booking fee kept</li>
                  <li>Full refund if the host declines or doesn&apos;t answer</li>
                </ul>
              </div>
            </div>
          </section>

          <p className="mt-10 text-sm">
            <Link
              href={`/tonight/${slugify(p.town)}`}
              onClick={(e) => {
                // Back to the same search: its filters plus the guest count picked on this page
                e.preventDefault();
                const path = `/tonight/${slugify(p.town)}`;
                const g = Number(new URLSearchParams(window.location.search).get("guests")) || 1;
                router.push(path + lastSearch(path, g));
              }}
              className="font-semibold underline"
            >
              ← More rooms tonight in {p.town}
            </Link>
          </p>
        </div>

        <aside className="md:sticky md:top-[112px]">{bookingBox}</aside>
      </div>
    </main>
  );
}
