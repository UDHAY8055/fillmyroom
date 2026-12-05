"use client";

import { useEffect, useState } from "react";
import { SAVED_EVENT, isSaved, toggleSaved } from "@/lib/local";

export default function HeartButton({
  propertyId,
  className = "",
  withLabel = false,
}: {
  propertyId: string;
  className?: string;
  withLabel?: boolean;
}) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () => setSaved(isSaved(propertyId));
    sync();
    window.addEventListener(SAVED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SAVED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [propertyId]);

  return (
    <button
      type="button"
      aria-label={saved ? "Remove from saved" : "Save"}
      aria-pressed={saved}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setSaved(toggleSaved(propertyId));
      }}
      className={`inline-flex items-center gap-1.5 ${className}`}
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)] transition-transform active:scale-90"
      >
        <path
          d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.1 5.2 3 1.6-1.9 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z"
          fill={saved ? "#A65A35" : "rgba(0,0,0,0.45)"}
          stroke="white"
          strokeWidth="2"
        />
      </svg>
      {withLabel && <span className="text-sm font-semibold underline">{saved ? "Saved" : "Save"}</span>}
    </button>
  );
}
