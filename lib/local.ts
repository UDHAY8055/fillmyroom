// Things remembered in this browser (no account needed): saved places and trips.
// Every access is wrapped in try/catch because browser storage can be blocked.

const SAVED_KEY = "fmr_saved";
const TRIPS_KEY = "fmr_trips";
export const SAVED_EVENT = "fmr-saved-change";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage blocked: ignore
  }
}

// ---------- Saved places (property ids) ----------
export function getSaved(): string[] {
  return read<string[]>(SAVED_KEY, []);
}

export function isSaved(propertyId: string) {
  return getSaved().includes(propertyId);
}

export function toggleSaved(propertyId: string): boolean {
  const list = getSaved();
  const next = list.includes(propertyId)
    ? list.filter((id) => id !== propertyId)
    : [propertyId, ...list].slice(0, 100);
  write(SAVED_KEY, next);
  try {
    window.dispatchEvent(new Event(SAVED_EVENT));
  } catch {}
  return next.includes(propertyId);
}

// ---------- Trips (booking ids) ----------
export type Trip = { id: string; at: string; kind?: "tonight" | "stay" };

export function getTrips(): Trip[] {
  return read<Trip[]>(TRIPS_KEY, []);
}

export function addTrip(bookingId: string, kind: "tonight" | "stay" = "tonight") {
  const list = getTrips().filter((t) => t.id !== bookingId);
  write(TRIPS_KEY, [{ id: bookingId, at: new Date().toISOString(), kind }, ...list].slice(0, 50));
}

export function removeTrip(bookingId: string) {
  write(
    TRIPS_KEY,
    getTrips().filter((t) => t.id !== bookingId)
  );
}

// ---------- Recently viewed places (property ids) ----------
const VIEWED_KEY = "fmr_viewed";

export function getViewed(): string[] {
  return read<string[]>(VIEWED_KEY, []);
}

export function addViewed(propertyId: string) {
  write(VIEWED_KEY, [propertyId, ...getViewed().filter((id) => id !== propertyId)].slice(0, 20));
}

// ---------- Recent searches ----------
const RECENT_KEY = "fmr_recent_searches";
export type RecentSearch = { name: string; url: string; label: string };

export function getRecentSearches(): RecentSearch[] {
  return read<RecentSearch[]>(RECENT_KEY, []);
}

export function addRecentSearch(s: RecentSearch) {
  write(RECENT_KEY, [s, ...getRecentSearches().filter((x) => x.url !== s.url)].slice(0, 5));
}
