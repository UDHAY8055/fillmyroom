"use client";

import { useState } from "react";
import { monthGrid, monthTitle, nightsList, toUTC } from "@/lib/dates";

const WEEK = ["S", "M", "T", "W", "T", "F", "S"];

/**
 * Airbnb-style calendar.
 * mode "range": pick check-in then checkout (unavailable = nights that can't be booked)
 * mode "multi": tap nights on/off (owner blocking dates); booked = nights shown as taken
 */
export default function Calendar({
  today,
  mode = "range",
  start = null,
  end = null,
  onRange,
  selected,
  onToggle,
  unavailable,
  months = 2,
}: {
  today: string;
  mode?: "range" | "multi";
  start?: string | null;
  end?: string | null;
  onRange?: (start: string | null, end: string | null) => void;
  selected?: Set<string>;
  onToggle?: (day: string) => void;
  unavailable?: Set<string>;
  months?: 1 | 2;
}) {
  const t = toUTC(today);
  const [offset, setOffset] = useState(0);
  const base = { y: t.getUTCFullYear(), m: t.getUTCMonth() + offset };

  const freeBetween = (a: string, b: string) => !nightsList(a, b).some((n) => unavailable?.has(n));

  function click(day: string) {
    if (mode === "multi") {
      onToggle?.(day);
      return;
    }
    if (!start || (start && end) || day <= start) {
      onRange?.(day, null);
    } else if (freeBetween(start, day)) {
      onRange?.(start, day);
    } else {
      onRange?.(day, null);
    }
  }

  function disabled(day: string) {
    if (day < today) return true;
    if (mode === "multi") return !!unavailable?.has(day);
    // Picking checkout: a taken night is fine as the checkout morning if the nights before are free
    if (start && !end && day > start) return !freeBetween(start, day);
    return !!unavailable?.has(day);
  }

  const renderMonth = (i: number) => {
    const y = base.y + Math.floor((base.m + i) / 12);
    const m = (((base.m + i) % 12) + 12) % 12;
    return (
      <div key={i} className="flex-1 min-w-0">
        <h3 className="text-center font-semibold mb-4">{monthTitle(y, m)}</h3>
        <div className="grid grid-cols-7 text-center text-xs font-semibold text-muted mb-2">
          {WEEK.map((w, k) => (
            <span key={k}>{w}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-y-1">
          {monthGrid(y, m).map((day, k) => {
            if (!day) return <span key={k} />;
            const off = disabled(day);
            const isStart = mode === "range" && day === start;
            const isEnd = mode === "range" && day === end;
            const inRange = mode === "range" && start && end && day > start && day < end;
            const picked = mode === "multi" && selected?.has(day);
            const taken = mode === "multi" && unavailable?.has(day);
            const n = toUTC(day).getUTCDate();
            return (
              <div
                key={day}
                className={`relative flex justify-center ${inRange ? "bg-[#F7F7F7]" : ""}`}
                style={
                  isStart && end
                    ? { backgroundImage: "linear-gradient(to right, transparent 50%, #F7F7F7 50%)" }
                    : isEnd && start
                      ? { backgroundImage: "linear-gradient(to left, transparent 50%, #F7F7F7 50%)" }
                      : undefined
                }
              >
                <button
                  type="button"
                  disabled={off}
                  onClick={() => click(day)}
                  aria-label={day}
                  aria-pressed={!!(isStart || isEnd || picked)}
                  className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full text-sm font-semibold transition ${
                    isStart || isEnd
                      ? "bg-ink text-white"
                      : picked
                        ? "bg-clay text-white"
                        : taken
                          ? "text-gray-300 line-through"
                          : off
                            ? "text-gray-300 cursor-not-allowed"
                            : "hover:border-2 hover:border-ink"
                  }`}
                >
                  {n}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOffset(offset - 1)}
        disabled={offset <= 0}
        aria-label="Previous month"
        className="absolute left-0 top-0 w-8 h-8 rounded-full grid place-items-center text-xl hover:bg-gray-100 disabled:opacity-25"
      >
        ‹
      </button>
      <button
        type="button"
        onClick={() => setOffset(offset + 1)}
        disabled={offset >= 11}
        aria-label="Next month"
        className="absolute right-0 top-0 w-8 h-8 rounded-full grid place-items-center text-xl hover:bg-gray-100 disabled:opacity-25"
      >
        ›
      </button>
      <div className="flex gap-10">
        {Array.from({ length: months }, (_, i) => renderMonth(i))}
      </div>
    </div>
  );
}
