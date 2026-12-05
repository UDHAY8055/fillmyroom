"use client";

import { useEffect, useState } from "react";
import { typeStyle } from "@/lib/listing";

// Airbnb-style gallery: 1 big + 4 small photos, "Show all photos", full-screen viewer
export default function PhotoGallery({
  photos,
  name,
  propertyType,
  badge,
}: {
  photos: string[];
  name: string;
  propertyType: string;
  badge?: string | null;
}) {
  const [viewer, setViewer] = useState<number | null>(null);
  const s = typeStyle(propertyType);

  // Arrow keys + Escape in the viewer
  useEffect(() => {
    if (viewer === null) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setViewer(null);
      if (e.key === "ArrowRight") setViewer((v) => (v === null ? v : (v + 1) % photos.length));
      if (e.key === "ArrowLeft") setViewer((v) => (v === null ? v : (v - 1 + photos.length) % photos.length));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewer, photos.length]);

  const badgeEl = badge ? (
    <span className="absolute top-4 left-4 bg-white text-ink text-sm font-semibold rounded-full px-4 py-1.5 shadow">
      {badge}
    </span>
  ) : null;

  if (photos.length === 0) {
    return (
      <div
        className="relative mt-6 aspect-[16/9] sm:aspect-[16/7] rounded-3xl grid place-items-center text-7xl"
        style={{ backgroundImage: `linear-gradient(135deg, ${s.from}, ${s.to})` }}
      >
        {s.emoji}
        {badgeEl}
      </div>
    );
  }

  return (
    <>
      <div className="relative mt-6 grid grid-cols-4 grid-rows-2 gap-2 aspect-[16/9] sm:aspect-[16/7] rounded-3xl overflow-hidden bg-gray-100">
        {photos.slice(0, 5).map((url, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={url}
            src={url}
            alt={`${name} photo ${i + 1}`}
            onClick={() => setViewer(i)}
            className={`w-full h-full object-cover cursor-pointer hover:brightness-90 transition ${
              i === 0
                ? photos.length === 1
                  ? "col-span-4 row-span-2"
                  : "col-span-4 sm:col-span-2 row-span-2"
                : "hidden sm:block"
            }`}
          />
        ))}
        {badgeEl}
        <button
          type="button"
          onClick={() => setViewer(0)}
          className="absolute bottom-4 right-4 bg-white text-sm font-semibold rounded-lg px-3 py-1.5 shadow border border-ink/20 hover:bg-gray-50"
        >
          ▦ Show all {photos.length} photos
        </button>
      </div>

      {viewer !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
          onClick={() => setViewer(null)}
        >
          <button className="absolute top-5 right-6 text-white text-4xl" aria-label="Close">
            ×
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photos[viewer]}
            alt={`${name} photo ${viewer + 1}`}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-[92vw] rounded-xl object-contain"
          />
          {photos.length > 1 && (
            <>
              <button
                aria-label="Previous photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setViewer((viewer - 1 + photos.length) % photos.length);
                }}
                className="absolute left-4 w-11 h-11 rounded-full bg-white/90 text-2xl grid place-items-center"
              >
                ‹
              </button>
              <button
                aria-label="Next photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setViewer((viewer + 1) % photos.length);
                }}
                className="absolute right-4 w-11 h-11 rounded-full bg-white/90 text-2xl grid place-items-center"
              >
                ›
              </button>
            </>
          )}
          <p className="absolute bottom-6 text-white/80 text-sm">
            {viewer + 1} / {photos.length}
          </p>
        </div>
      )}
    </>
  );
}
