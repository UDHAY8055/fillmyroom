"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { amenity } from "@/lib/listing";

type Review = { id: string; guest_name: string; rating: number; comment: string; created_at: string };

// Description, "What this place offers" and guest reviews — shared by the place and booking pages
export default function PlaceExtras({
  propertyId,
  description,
  amenities,
}: {
  propertyId: string;
  description?: string | null;
  amenities?: string[] | null;
}) {
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    supabase
      .from("reviews")
      .select("id, guest_name, rating, comment, created_at")
      .eq("property_id", propertyId)
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data }) => setReviews((data ?? []) as Review[]));
  }, [propertyId]);

  const list = (amenities ?? []).map(amenity).filter((a): a is NonNullable<typeof a> => !!a);
  const avg = reviews && reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  const shown = showAll ? reviews ?? [] : (reviews ?? []).slice(0, 6);

  return (
    <>
      {description && description.trim() && (
        <section className="mt-6 border-t border-line pt-6">
          <h3 className="text-lg font-semibold">About this place</h3>
          <p className="mt-2 whitespace-pre-line text-ink/85 leading-relaxed">{description}</p>
        </section>
      )}

      {list.length > 0 && (
        <section className="mt-6 border-t border-line pt-6">
          <h3 className="text-lg font-semibold">What this place offers</h3>
          <div className="mt-4 grid grid-cols-2 gap-y-3 gap-x-6">
            {list.map((a) => (
              <div key={a.value} className="flex items-center gap-3">
                <span className="text-xl">{a.icon}</span>
                <span>{a.label}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-6 border-t border-line pt-6">
        <h3 className="text-lg font-semibold">
          {reviews && reviews.length > 0
            ? `★ ${avg.toFixed(2)} · ${reviews.length} review${reviews.length > 1 ? "s" : ""}`
            : "Reviews"}
        </h3>
        {reviews !== null && reviews.length === 0 && (
          <p className="mt-2 text-sm text-muted">No reviews yet. Guests can review after a confirmed stay.</p>
        )}
        <div className="mt-4 grid sm:grid-cols-2 gap-6">
          {shown.map((r) => (
            <div key={r.id}>
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-clay-light text-clay font-bold grid place-items-center">
                  {r.guest_name.charAt(0).toUpperCase()}
                </span>
                <div>
                  <p className="font-semibold text-sm">{r.guest_name}</p>
                  <p className="text-xs text-muted">
                    {new Date(r.created_at).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
                  </p>
                </div>
              </div>
              <p className="mt-2 text-sm">{"★".repeat(r.rating)}<span className="text-gray-300">{"★".repeat(5 - r.rating)}</span></p>
              {r.comment && <p className="mt-1 text-sm text-ink/85">{r.comment}</p>}
            </div>
          ))}
        </div>
        {reviews && reviews.length > 6 && !showAll && (
          <button
            onClick={() => setShowAll(true)}
            className="mt-5 rounded-xl border border-ink px-5 py-2.5 text-sm font-semibold hover:bg-gray-50"
          >
            Show all {reviews.length} reviews
          </button>
        )}
      </section>
    </>
  );
}
