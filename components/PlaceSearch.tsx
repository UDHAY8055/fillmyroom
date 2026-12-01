"use client";

import { useEffect, useRef, useState } from "react";
import { POPULAR, searchPlaces, type Place } from "@/lib/places";

export default function PlaceSearch({
  initialValue = "",
  onSelect,
  onType,
  placeholder = "Search destinations",
  inputClassName = "",
}: {
  initialValue?: string;
  onSelect: (place: Place) => void;
  onType?: (text: string) => void;
  placeholder?: string;
  inputClassName?: string;
}) {
  const [query, setQuery] = useState(initialValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  const results = query.trim() ? searchPlaces(query) : POPULAR.slice(0, 6);

  // Close the list when clicking somewhere else
  useEffect(() => {
    function close(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  function choose(p: Place) {
    setQuery(p.name);
    setOpen(false);
    onSelect(p);
  }

  return (
    <div ref={boxRef} className="relative w-full">
      <input
        value={query}
        autoComplete="off"
        placeholder={placeholder}
        className={inputClassName}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setActive(0);
          onType?.(e.target.value);
        }}
        onKeyDown={(e) => {
          if (!open) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && results[active]) {
            e.preventDefault();
            choose(results[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />

      {open && (
        <div className="absolute left-0 top-full mt-4 w-[min(420px,85vw)] bg-white rounded-3xl border border-line shadow-[0_8px_28px_rgba(0,0,0,0.15)] py-3 z-30">
          {!query.trim() && (
            <p className="px-6 pb-2 text-xs font-semibold text-muted">Popular destinations</p>
          )}
          {results.length === 0 ? (
            <p className="px-6 py-3 text-sm text-muted">No places found. Try a nearby town.</p>
          ) : (
            results.map((p, i) => (
              <button
                type="button"
                key={p.name + p.state}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(p)}
                onMouseEnter={() => setActive(i)}
                className={`w-full flex items-center gap-4 px-6 py-2.5 text-left ${
                  i === active ? "bg-gray-100" : ""
                }`}
              >
                <span className="w-11 h-11 shrink-0 rounded-xl bg-gray-100 grid place-items-center text-lg">
                  📍
                </span>
                <span>
                  <span className="block text-sm font-medium text-ink">{p.name}</span>
                  <span className="block text-xs text-muted">{p.state}</span>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}