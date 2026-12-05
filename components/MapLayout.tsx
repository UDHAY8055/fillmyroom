"use client";

import { useState, type ReactNode } from "react";
import ResultsMap, { type Pin } from "@/components/ResultsMap";

// List on the left, sticky map on the right (computer). On phones a
// floating "Show map / Show list" button switches between the two.
export default function MapLayout({
  pins,
  children,
}: {
  pins: Pin[];
  children: (hover: (id: string | null) => void) => ReactNode;
}) {
  const [active, setActive] = useState<string | null>(null);
  const [mobileMap, setMobileMap] = useState(false);
  const hasMap = pins.length > 0;

  return (
    <div className="lg:flex lg:gap-6">
      <div className={`${hasMap && mobileMap ? "hidden" : ""} lg:block flex-1 min-w-0`}>{children(setActive)}</div>
      {hasMap && (
        <div className={`${mobileMap ? "block" : "hidden"} lg:block lg:w-[40%] shrink-0 mt-6`}>
          <div className="h-[calc(100dvh-230px)] lg:sticky lg:top-[170px] lg:h-[calc(100vh-190px)]">
            <ResultsMap pins={pins} active={active} />
          </div>
        </div>
      )}
      {hasMap && (
        <button
          onClick={() => {
            setMobileMap(!mobileMap);
            window.scrollTo({ top: 0 });
          }}
          className="lg:hidden fixed bottom-20 sm:bottom-8 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white shadow-lg hover:scale-105 transition"
        >
          {mobileMap ? "Show list" : "Show map"}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {mobileMap ? (
              <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
            ) : (
              <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" />
            )}
          </svg>
        </button>
      )}
    </div>
  );
}
