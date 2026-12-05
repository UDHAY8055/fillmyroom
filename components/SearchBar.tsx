"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PLACES, POPULAR, searchPlaces, slugify, tagline, type Place } from "@/lib/places";
import { COORDS, km } from "@/lib/geo";
import { addRecentSearch, getRecentSearches, type RecentSearch } from "@/lib/local";
import PlaceIcon from "@/components/PlaceIcon";
import { nightDate, stayDates, todayDate } from "@/lib/night";
import { fmtDay, fmtRange, nightsBetween } from "@/lib/dates";
import Calendar from "@/components/Calendar";
import { NO_GUESTS, guestCount, guestLabel, searchUrl, staysUrl, type Guests } from "@/lib/search";

type Panel = "where" | "when" | "who" | null;

const GUEST_ROWS: { key: keyof Guests; title: string; sub: string }[] = [
  { key: "adults", title: "Adults", sub: "Ages 13 or above" },
  { key: "children", title: "Children", sub: "Ages 2–12" },
  { key: "infants", title: "Infants", sub: "Under 2" },
  { key: "pets", title: "Pets", sub: "Only places that allow pets" },
];

function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        aria-label={`Fewer ${label}`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
        className="w-8 h-8 rounded-full border border-gray-400 grid place-items-center text-lg leading-none disabled:opacity-25 disabled:cursor-not-allowed hover:border-ink"
      >
        −
      </button>
      <span className="w-5 text-center">{value}</span>
      <button
        type="button"
        aria-label={`More ${label}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        className="w-8 h-8 rounded-full border border-gray-400 grid place-items-center text-lg leading-none disabled:opacity-25 disabled:cursor-not-allowed hover:border-ink"
      >
        +
      </button>
    </div>
  );
}

/**
 * Airbnb-style search: Where | When | Who with pop-up panels.
 * layout "bar" = one long pill (desktop), "stack" = cards on top of each other (phone).
 */
export default function SearchBar({
  initialPlace = null,
  initialGuests = NO_GUESTS,
  layout = "bar",
  startOpen = null,
  initialMode = "tonight",
  initialRange = null,
  onSearched,
}: {
  initialPlace?: Place | null;
  initialGuests?: Guests;
  layout?: "bar" | "stack";
  startOpen?: Panel;
  initialMode?: "tonight" | "dates";
  initialRange?: { start: string; end: string } | null;
  onSearched?: () => void;
}) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(startOpen);
  const [query, setQuery] = useState(initialPlace?.name ?? "");
  const [picked, setPicked] = useState<Place | null>(initialPlace);
  const [guests, setGuests] = useState<Guests>(initialGuests);
  const [hl, setHl] = useState(0);
  const [needPlace, setNeedPlace] = useState(false);
  const [night, setNight] = useState<{ checkIn: string; checkOut: string } | null>(null);
  const [today, setToday] = useState("");
  const [mode, setMode] = useState<"tonight" | "dates">(initialMode);
  const [range, setRange] = useState<{ start: string | null; end: string | null }>({
    start: initialRange?.start ?? null,
    end: initialRange?.end ?? null,
  });
  const [needDates, setNeedDates] = useState(false);
  const [stackWhen, setStackWhen] = useState(false);
  const [recent, setRecent] = useState<RecentSearch[]>([]);
  const [near, setNear] = useState<{ status: "idle" | "locating" | "done" | "error"; list: { place: Place; dist: number }[]; msg?: string }>({
    status: "idle",
    list: [],
  });
  const boxRef = useRef<HTMLDivElement>(null);
  const whereRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNight(stayDates(nightDate()));
    setToday(todayDate());
    setRecent(getRecentSearches().slice(0, 3));
  }, []);

  function findNearby() {
    if (!("geolocation" in navigator)) {
      setNear({ status: "error", list: [], msg: "Your browser can't share location." });
      return;
    }
    setNear({ status: "locating", list: [] });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const me: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        const list = PLACES.filter((p) => COORDS[p.name])
          .map((p) => ({ place: p, dist: km(me, COORDS[p.name]) }))
          .sort((a, b) => a.dist - b.dist)
          .slice(0, 6);
        setNear({ status: "done", list });
      },
      () => setNear({ status: "error", list: [], msg: "Location is off. Allow location access, or type a place." }),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }
    );
  }

  useEffect(() => {
    if (startOpen === "where") whereRef.current?.focus();
  }, [startOpen]);

  // Close panels on outside click / Escape (bar layout)
  useEffect(() => {
    if (layout !== "bar") return;
    function onDown(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setPanel(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setPanel(null);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [layout]);

  const results = query.trim() && query !== picked?.name ? searchPlaces(query, 7) : POPULAR.slice(0, 7);
  const showingSuggestions = !(query.trim() && query !== picked?.name);

  function choose(p: Place) {
    setPicked(p);
    setQuery(p.name);
    setNeedPlace(false);
    setHl(0);
    setPanel(layout === "bar" ? "who" : null);
  }

  function submit(e?: React.FormEvent) {
    e?.preventDefault();
    const place = picked ?? (query.trim() ? searchPlaces(query)[0] : undefined);
    if (!place) {
      setNeedPlace(true);
      setPanel("where");
      whereRef.current?.focus();
      return;
    }
    if (mode === "dates") {
      if (!range.start || !range.end) {
        setNeedDates(true);
        setPanel("when");
        setStackWhen(true);
        return;
      }
      setPanel(null);
      const url = staysUrl(slugify(place.name), range.start, range.end, guests);
      addRecentSearch({ name: place.name, url, label: `${fmtRange(range.start, range.end)} · ${guestLabel(guests) === "Add guests" ? "1 guest" : guestLabel(guests)}` });
      router.push(url);
      onSearched?.();
      return;
    }
    setPanel(null);
    const url = searchUrl(slugify(place.name), guests);
    addRecentSearch({ name: place.name, url, label: `Tonight · ${guestLabel(guests) === "Add guests" ? "1 guest" : guestLabel(guests)}` });
    router.push(url);
    onSearched?.();
  }

  const whenLabel =
    mode === "tonight"
      ? night
        ? `Tonight, ${night.checkIn}`
        : "Tonight"
      : range.start && range.end
        ? fmtRange(range.start, range.end)
        : range.start
          ? `${fmtDay(range.start)} – checkout?`
          : "Add dates";

  const setG = (k: keyof Guests, n: number) => {
    const next = { ...guests, [k]: n };
    // Children, infants or pets need at least one adult
    if (k !== "adults" && n > 0 && next.adults === 0) next.adults = 1;
    setGuests(next);
  };

  // ---------- Panels ----------
  const row = "w-full flex items-center gap-4 rounded-xl px-2 py-2 text-left hover:bg-gray-100";
  const wherePanel = (
    <div>
      {needPlace && <p className="px-2 pb-2 text-sm text-red-600">Choose where you&apos;re staying.</p>}

      {showingSuggestions && recent.length > 0 && (
        <div className="mb-3">
          <p className="px-2 pb-2 text-xs font-semibold text-muted">Recent searches</p>
          {recent.map((r) => (
            <button
              type="button"
              key={r.url}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setPanel(null);
                router.push(r.url);
                onSearched?.();
              }}
              className={row}
            >
              <PlaceIcon kind="recent" />
              <span className="min-w-0">
                <span className="block font-medium truncate">{r.name}</span>
                <span className="block text-sm text-muted truncate">{r.label}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {showingSuggestions && (
        <>
          <p className="px-2 pb-2 text-xs font-semibold text-muted">Suggested destinations</p>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={findNearby} className={row}>
            <PlaceIcon kind="nearby" />
            <span>
              <span className="block font-medium">Nearby</span>
              <span className={`block text-sm ${near.status === "error" ? "text-red-600" : "text-muted"}`}>
                {near.status === "locating"
                  ? "Finding where you are…"
                  : near.status === "error"
                    ? near.msg
                    : near.status === "done"
                      ? "Closest places to you"
                      : "Find places around you"}
              </span>
            </span>
          </button>
          {near.status === "done" &&
            near.list.map(({ place: p, dist }) => (
              <button
                type="button"
                key={`near-${p.name}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(p)}
                className={`${row} pl-6`}
              >
                <PlaceIcon place={p} size={48} />
                <span className="min-w-0">
                  <span className="block font-medium truncate">
                    {p.name}, <span className="font-normal text-muted">{p.state}</span>
                  </span>
                  <span className="block text-sm text-muted truncate">
                    {dist < 5 ? "You're here" : `About ${Math.round(dist)} km away`}
                  </span>
                </span>
              </button>
            ))}
        </>
      )}

      {!showingSuggestions && <p className="px-2 pb-2 text-xs font-semibold text-muted">Places</p>}
      {results.length === 0 && <p className="px-2 py-3 text-sm text-muted">No places found. Try a nearby town.</p>}
      {results.map((p, i) => (
        <button
          type="button"
          key={p.name + p.state}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => choose(p)}
          onMouseEnter={() => setHl(i)}
          className={`w-full flex items-center gap-4 rounded-xl px-2 py-2 text-left ${i === hl ? "bg-gray-100" : ""}`}
        >
          <PlaceIcon place={p} />
          <span className="min-w-0">
            <span className="block font-medium truncate">
              {p.name}
              {!showingSuggestions && <span className="text-muted font-normal">, {p.state}</span>}
            </span>
            <span className="block text-sm text-muted truncate">{tagline(p) === p.state && !showingSuggestions ? "" : tagline(p)}</span>
          </span>
        </button>
      ))}
    </div>
  );

  const modeSwitch = (
    <div className="flex justify-center">
      <div className="inline-flex rounded-full bg-gray-100 p-1 text-sm font-semibold">
        {(["dates", "tonight"] as const).map((m) => (
          <button
            type="button"
            key={m}
            onClick={() => {
              setMode(m);
              setNeedDates(false);
            }}
            className={`rounded-full px-8 py-2 transition ${mode === m ? "bg-white shadow-sm" : "text-muted hover:text-ink"}`}
          >
            {m === "dates" ? "Dates" : "Tonight 🌙"}
          </button>
        ))}
      </div>
    </div>
  );

  const tonightCards = (
    <>
      <div className="mt-5 grid sm:grid-cols-2 gap-3">
        <div className="rounded-2xl border-2 border-ink p-4">
          <p className="text-xs font-bold uppercase tracking-wide">Check-in</p>
          <p className="mt-1 text-lg font-semibold">{night ? `Tonight, ${night.checkIn}` : "Tonight"}</p>
          <p className="text-sm text-muted">Anytime before the owner&apos;s latest check-in</p>
        </div>
        <div className="rounded-2xl border border-line p-4">
          <p className="text-xs font-bold uppercase tracking-wide">Checkout</p>
          <p className="mt-1 text-lg font-semibold">{night ? `${night.checkOut}, 11 AM` : "Tomorrow, 11 AM"}</p>
          <p className="text-sm text-muted">One night stay</p>
        </div>
      </div>
      <p className="mt-4 text-sm text-muted">
        🌙 Rooms owners couldn&apos;t fill <span className="text-ink font-semibold">tonight</span>, at up to half price.
        Arriving after midnight? Until 6 AM you&apos;re still booking last night.
      </p>
    </>
  );

  const datesPicker = (months: 1 | 2) =>
    today ? (
      <div className="mt-6">
        <Calendar
          today={today}
          months={months}
          start={range.start}
          end={range.end}
          onRange={(st, en) => {
            setRange({ start: st, end: en });
            setNeedDates(false);
            if (st && en && layout === "bar") setPanel("who");
          }}
        />
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className={needDates ? "text-red-600 font-semibold" : "text-muted"}>
            {needDates
              ? "Choose your check-in and checkout dates."
              : range.start && range.end
                ? `${nightsBetween(range.start, range.end)} night${nightsBetween(range.start, range.end) > 1 ? "s" : ""} · usual prices · owner confirms`
                : range.start
                  ? "Now pick your checkout date"
                  : "Pick your check-in date"}
          </span>
          {(range.start || range.end) && (
            <button type="button" onClick={() => setRange({ start: null, end: null })} className="font-semibold underline">
              Clear dates
            </button>
          )}
        </div>
      </div>
    ) : null;

  const whenPanel = (
    <div className="p-2">
      {modeSwitch}
      {mode === "tonight" ? tonightCards : datesPicker(2)}
    </div>
  );

  const whoPanel = (
    <div className="divide-y divide-line">
      {GUEST_ROWS.map((r) => (
        <div key={r.key} className="flex items-center justify-between gap-6 py-4 first:pt-1 last:pb-1">
          <div>
            <p className="font-semibold">{r.title}</p>
            <p className="text-sm text-muted">{r.sub}</p>
          </div>
          <Stepper
            label={r.title.toLowerCase()}
            value={guests[r.key]}
            min={0}
            max={r.key === "adults" ? 16 : r.key === "children" ? 10 : 5}
            onChange={(n) => setG(r.key, n)}
          />
        </div>
      ))}
    </div>
  );

  const searchIcon = (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );

  // ---------- Stacked layout (phone) ----------
  if (layout === "stack") {
    const card = "rounded-3xl bg-white shadow-[0_6px_20px_rgba(0,0,0,0.10)] border border-line";
    return (
      <form onSubmit={submit} className="space-y-3">
        <div className={`${card} p-5`}>
          <h2 className="text-2xl font-bold">Where?</h2>
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-gray-300 px-4 py-3">
            {searchIcon}
            <input
              ref={whereRef}
              value={query}
              autoComplete="off"
              onChange={(e) => {
                setQuery(e.target.value);
                setPicked(null);
                setHl(0);
              }}
              placeholder="Search destinations"
              className="w-full bg-transparent outline-none text-sm"
            />
          </div>
          <div className="mt-3 max-h-[38vh] overflow-y-auto">{wherePanel}</div>
        </div>
        {stackWhen ? (
          <div className={`${card} p-5`}>
            <h2 className="text-2xl font-bold mb-4">When?</h2>
            {modeSwitch}
            {mode === "tonight" ? tonightCards : datesPicker(1)}
            <button type="button" onClick={() => setStackWhen(false)} className="mt-4 w-full rounded-xl border border-ink py-2.5 text-sm font-semibold">
              Done
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setStackWhen(true)} className={`${card} w-full px-5 py-4 flex justify-between items-center`}>
            <span className="text-sm text-muted">When</span>
            <span className="text-sm font-semibold">{whenLabel}</span>
          </button>
        )}
        <div className={`${card} px-5 py-4`}>
          <h2 className="text-lg font-bold">Who&apos;s coming?</h2>
          {whoPanel}
        </div>
        <button className="w-full flex items-center justify-center gap-2 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl py-3.5 transition">
          {searchIcon} Search
        </button>
      </form>
    );
  }

  // ---------- Bar layout (desktop) ----------
  const seg = (name: Exclude<Panel, null>) =>
    `relative rounded-full transition ${
      panel === name ? "bg-white shadow-[0_6px_20px_rgba(0,0,0,0.15)]" : panel ? "hover:bg-gray-200" : "hover:bg-gray-100"
    }`;

  return (
    <div ref={boxRef} className="relative w-full max-w-[850px] mx-auto">
      <form
        onSubmit={submit}
        className={`grid grid-cols-[1.2fr_1fr_1fr] items-center rounded-full border border-line shadow-[0_3px_12px_rgba(0,0,0,0.08)] ${
          panel ? "bg-gray-100" : "bg-white"
        }`}
      >
        <label className={`${seg("where")} px-8 py-3.5 cursor-text`} onClick={() => setPanel("where")}>
          <span className="block text-xs font-semibold">Where</span>
          <input
            ref={whereRef}
            value={query}
            autoComplete="off"
            onFocus={() => setPanel("where")}
            onChange={(e) => {
              setQuery(e.target.value);
              setPicked(null);
              setHl(0);
              setPanel("where");
            }}
            onKeyDown={(e) => {
              if (panel !== "where") return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setHl((h) => Math.min(h + 1, results.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setHl((h) => Math.max(h - 1, 0));
              } else if (e.key === "Enter" && results[hl] && !picked) {
                e.preventDefault();
                choose(results[hl]);
              }
            }}
            placeholder="Search destinations"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted"
          />
        </label>

        <button type="button" className={`${seg("when")} px-6 py-3.5 text-left`} onClick={() => setPanel(panel === "when" ? null : "when")}>
          <span className="block text-xs font-semibold">When</span>
          <span className={`block text-sm truncate ${mode === "dates" && range.start ? "text-ink" : "text-muted"}`}>{whenLabel}</span>
        </button>

        <div className={`${seg("who")} flex items-center justify-between gap-2 pl-6 pr-2 py-2`}>
          <button type="button" className="text-left min-w-0 flex-1 py-1.5" onClick={() => setPanel(panel === "who" ? null : "who")}>
            <span className="block text-xs font-semibold">Who</span>
            <span className={`block text-sm truncate ${guestCount(guests) ? "text-ink" : "text-muted"}`}>{guestLabel(guests)}</span>
          </button>
          <button
            type="submit"
            aria-label="Search"
            className={`shrink-0 flex items-center justify-center gap-2 bg-clay hover:bg-clay-dark text-white font-semibold rounded-full h-12 transition-all ${
              panel ? "px-5" : "w-12"
            }`}
          >
            {searchIcon}
            {panel && <span>Search</span>}
          </button>
        </div>
      </form>

      {panel && (
        <div
          className={`absolute top-full mt-3 z-40 bg-white rounded-[32px] shadow-[0_8px_28px_rgba(0,0,0,0.18)] p-6 max-h-[70vh] overflow-y-auto ${
            panel === "where" ? "left-0 w-[440px]" : panel === "when" ? "left-0 right-0" : "right-0 w-[420px]"
          }`}
        >
          {panel === "where" && wherePanel}
          {panel === "when" && whenPanel}
          {panel === "who" && whoPanel}
        </div>
      )}
    </div>
  );
}
