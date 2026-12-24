"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import HeartButton from "@/components/HeartButton";
import { discount, isWholePlace, rupees, typeStyle } from "@/lib/listing";
import type { Rating } from "@/lib/ratings";

export type ListingCardData = {
  offerId?: string | null; // tonight's offer (if any)
  propertyId: string;
  name: string;
  propertyType: string;
  town: string;
  photo?: string | null;
  photos?: string[] | null;
  normalPrice: number;
  price?: number | null; // tonight's price (if available)
  roomsLeft?: number | null;
  maxGuests?: number | null;
  latestCheckin?: string | null;
  rating?: Rating | null;
  // Guests chosen in the search, carried to the booking page
  guests?: number;
  // Not bookable tonight because the deal is full or check-in has closed (else: not posted)
  tonightStatus?: "sold_out" | "closed" | null;
  // Future dates search: show the total for these nights
  stay?: { checkin: string; checkout: string; nights: number; guests?: number } | null;
};

export const isGuestFavourite = (r?: Rating | null) => !!r && r.count >= 3 && r.avg >= 4.8;

const arrow =
  "absolute top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/95 shadow grid place-items-center text-lg leading-none opacity-0 group-hover:opacity-100 transition hover:scale-105";

export default function ListingCard({ data, className = "" }: { data: ListingCardData; className?: string }) {
  const s = typeStyle(data.propertyType);
  const photos = data.photos && data.photos.length ? data.photos.slice(0, 5) : data.photo ? [data.photo] : [];
  const stay = data.stay ?? null;
  const available = !stay && !!data.offerId && data.price != null;
  const off = available ? discount(data.price!, data.normalPrice) : 0;
  const fav = isGuestFavourite(data.rating);
  const [idx, setIdx] = useState(0);
  const strip = useRef<HTMLDivElement>(null);

  function go(e: React.MouseEvent, dir: number) {
    e.preventDefault();
    e.stopPropagation();
    const el = strip.current;
    if (!el) return;
    const next = Math.max(0, Math.min(photos.length - 1, idx + dir));
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    setIdx(next);
  }

  const g = data.guests && data.guests > 1 ? `?guests=${data.guests}` : "";
  const href = stay
    ? `/stay/${data.propertyId}?checkin=${stay.checkin}&checkout=${stay.checkout}${stay.guests && stay.guests > 1 ? `&guests=${stay.guests}` : ""}`
    : available
      ? `/book/${data.offerId}${g}`
      : `/stay/${data.propertyId}${g}`;

  return (
    <Link href={href} className={`group block ${className}`}>
      <div
        className="relative aspect-square rounded-2xl overflow-hidden"
        style={{ backgroundImage: `linear-gradient(135deg, ${s.from}, ${s.to})` }}
      >
        {photos.length > 0 ? (
          <div
            ref={strip}
            onScroll={(e) => {
              const el = e.currentTarget;
              setIdx(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
            }}
            className="flex h-full w-full overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {photos.map((url, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={url}
                src={url}
                alt={i === 0 ? data.name : ""}
                loading="lazy"
                className="h-full w-full shrink-0 snap-center object-cover"
              />
            ))}
          </div>
        ) : (
          <div className="h-full w-full grid place-items-center text-5xl">{s.emoji}</div>
        )}

        {/* Badges */}
        {fav ? (
          <span className="absolute top-3 left-3 bg-white text-ink text-[13px] font-semibold rounded-full px-3 py-1.5 shadow">
            Guest favourite
          </span>
        ) : available && off > 0 ? (
          <span className="absolute top-3 left-3 bg-white text-ink text-[13px] font-semibold rounded-full px-3 py-1.5 shadow">
            {off}% off tonight
          </span>
        ) : !available && !stay ? (
          <span className="absolute top-3 left-3 bg-white/90 text-muted text-[13px] font-semibold rounded-full px-3 py-1.5 shadow">
            {data.tonightStatus === "sold_out"
              ? "Sold out tonight"
              : data.tonightStatus === "closed"
                ? "Check-in closed tonight"
                : "Not posted tonight"}
          </span>
        ) : null}
        <HeartButton propertyId={data.propertyId} className="absolute top-3 right-3" />

        {/* Photo arrows + dots */}
        {photos.length > 1 && (
          <>
            {idx > 0 && (
              <button type="button" aria-label="Previous photo" onClick={(e) => go(e, -1)} className={`${arrow} left-3`}>
                ‹
              </button>
            )}
            {idx < photos.length - 1 && (
              <button type="button" aria-label="Next photo" onClick={(e) => go(e, 1)} className={`${arrow} right-3`}>
                ›
              </button>
            )}
            <div className="absolute bottom-3 inset-x-0 flex justify-center gap-1.5 pointer-events-none">
              {photos.map((_, i) => (
                <span key={i} className={`h-1.5 w-1.5 rounded-full ${i === idx ? "bg-white" : "bg-white/60"}`} />
              ))}
            </div>
          </>
        )}
        {available && !isWholePlace(data.propertyType) && data.roomsLeft != null && data.roomsLeft <= 2 && (
          <span className="absolute bottom-3 left-3 bg-black/60 text-white text-xs font-semibold rounded-full px-2.5 py-1">
            Only {data.roomsLeft} left
          </span>
        )}
      </div>

      <div className="mt-3 flex items-start justify-between gap-2">
        <h3 className="text-[15px] font-semibold truncate">
          {s.label} in {data.town}
        </h3>
        <span className="shrink-0 text-[15px]">
          {data.rating && data.rating.count > 0 ? (
            <>
              ★ {data.rating.avg.toFixed(2)}
              <span className="text-muted"> ({data.rating.count})</span>
            </>
          ) : (
            "★ New"
          )}
        </span>
      </div>
      <p className="text-[15px] text-muted truncate">{data.name}</p>
      {data.maxGuests ? (
        <p className="text-[15px] text-muted truncate">
          Up to {data.maxGuests} guest{data.maxGuests > 1 ? "s" : ""}
          {available && data.latestCheckin ? ` · check-in till ${data.latestCheckin}` : ""}
        </p>
      ) : null}
      <p className="mt-1 text-[15px]">
        {stay ? (
          <>
            <span className="font-semibold">{rupees(data.normalPrice)}</span> night ·{" "}
            <span className="underline decoration-1 underline-offset-2">{rupees(data.normalPrice * stay.nights)} total</span>
          </>
        ) : available ? (
          <>
            <span className="text-muted line-through">{rupees(data.normalPrice)}</span>{" "}
            <span className="font-semibold underline decoration-1 underline-offset-2">{rupees(data.price!)}</span> tonight
          </>
        ) : (
          <span className="text-muted">Usually {rupees(data.normalPrice)} a night</span>
        )}
      </p>
      {available && off > 0 && (
        <span className="mt-1.5 inline-block rounded-md bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-700">
          {off}% tonight discount
        </span>
      )}
    </Link>
  );
}
