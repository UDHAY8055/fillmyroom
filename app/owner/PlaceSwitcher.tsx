"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type PlaceSummary = {
  id: string;
  name: string;
  town: string;
  property_type: string;
  approved: boolean;
  photos: string[] | null;
};

const TYPE_LABEL: Record<string, string> = { room: "Room", homestay: "Homestay", farmhouse: "Farmhouse", villa: "Villa" };
const SHOW = 60; // rows drawn at once; search narrows the rest

// "Your places" bar + searchable list, for owners with more than one property
export default function PlaceSwitcher({
  places,
  selectedId,
  onSelect,
  onAddNew,
}: {
  places: PlaceSummary[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAddNew: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "live" | "waiting">("all");
  const input = useRef<HTMLInputElement>(null);
  const current = places.find((p) => p.id === selectedId);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const live = places.filter((p) => p.approved).length;
  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    return places.filter(
      (p) =>
        (filter === "all" || (filter === "live" ? p.approved : !p.approved)) &&
        (!s || p.name.toLowerCase().includes(s) || p.town.toLowerCase().includes(s))
    );
  }, [places, q, filter]);

  const chip = (on: boolean) =>
    `shrink-0 rounded-full border px-3 py-1.5 text-sm ${on ? "border-ink bg-ink text-white" : "border-gray-300 hover:border-ink"}`;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="mt-6 w-full flex items-center gap-3 rounded-2xl border border-gray-300 px-4 py-3 text-left hover:border-ink transition"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold uppercase tracking-wide text-muted">
            Your places · {places.length}
          </span>
          <span className="block font-semibold truncate">
            {current ? `${current.name}, ${current.town}` : "Choose a place"}
          </span>
        </span>
        <span className="shrink-0 text-sm font-semibold underline">Switch</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center" onClick={() => setOpen(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between px-5 pt-5">
              <h2 className="text-lg font-semibold">Your places</h2>
              <button onClick={() => setOpen(false)} aria-label="Close" className="h-8 w-8 rounded-full hover:bg-gray-100">
                ✕
              </button>
            </div>
            <div className="px-5 pt-3">
              <input
                ref={input}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by name or town"
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-ink"
              />
              <div className="mt-3 flex gap-2 overflow-x-auto [scrollbar-width:none]">
                <button className={chip(filter === "all")} onClick={() => setFilter("all")}>
                  All {places.length}
                </button>
                <button className={chip(filter === "live")} onClick={() => setFilter("live")}>
                  Live {live}
                </button>
                <button className={chip(filter === "waiting")} onClick={() => setFilter("waiting")}>
                  Waiting {places.length - live}
                </button>
              </div>
            </div>

            <div className="mt-3 flex-1 overflow-y-auto px-3 pb-2">
              {matches.length === 0 && <p className="px-2 py-6 text-center text-sm text-muted">No places match.</p>}
              {matches.slice(0, SHOW).map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    onSelect(p.id);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-gray-100 ${
                    p.id === selectedId ? "bg-gray-100" : ""
                  }`}
                >
                  {p.photos?.[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.photos[0]} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <span className="h-12 w-12 shrink-0 rounded-lg bg-gray-100 grid place-items-center">🏠</span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium truncate">{p.name}</span>
                    <span className="block text-sm text-muted truncate">
                      {TYPE_LABEL[p.property_type] ?? "Place"} · {p.town}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                      p.approved ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {p.approved ? "Live" : "Waiting"}
                  </span>
                  {p.id === selectedId && <span className="shrink-0 text-sm">✓</span>}
                </button>
              ))}
              {matches.length > SHOW && (
                <p className="px-2 py-3 text-center text-sm text-muted">
                  Showing {SHOW} of {matches.length}. Type a name or town to find the rest.
                </p>
              )}
            </div>

            <div className="border-t border-line p-4">
              <button
                onClick={() => {
                  setOpen(false);
                  onAddNew();
                }}
                className="w-full rounded-xl border border-ink py-3 font-semibold hover:bg-gray-50"
              >
                + List another place
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
