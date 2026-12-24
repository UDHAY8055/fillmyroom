import { AMENITIES } from "@/lib/listing";

// Town page filters live in the address (?type=villa&amen=wifi,pets&max=1500&fav=1&sort=rating),
// so a refresh, a shared link or the "More rooms" link brings back exactly the same results.
export type TownFilters = { type: string; amen: string[]; maxPrice: number; fav: boolean; sort: string };

const TYPES = ["room", "homestay", "farmhouse", "villa"];
const AMEN = AMENITIES.map((a) => a.value);
const SORTS = ["price", "rating", "discount"];

export function readFilters(params: URLSearchParams, petsFromGuests = false): TownFilters {
  const t = params.get("type") ?? "";
  const amen = (params.get("amen") ?? "").split(",").filter((a) => AMEN.includes(a));
  if (petsFromGuests && !amen.includes("pets")) amen.push("pets");
  const max = Number(params.get("max"));
  const sort = params.get("sort") ?? "";
  return {
    type: TYPES.includes(t) ? t : "all",
    amen,
    maxPrice: Number.isFinite(max) && max > 0 ? max : 0,
    fav: params.get("fav") === "1",
    sort: SORTS.includes(sort) ? sort : "price",
  };
}

const lastKey = (path: string) => `fmr_last_search:${path}`;

// Writes the filters into the address (no reload) and remembers them for the "More rooms" link
export function writeFilters(f: TownFilters) {
  const q = new URLSearchParams(window.location.search);
  const set = (k: string, v: string | null) => (v ? q.set(k, v) : q.delete(k));
  set("type", f.type !== "all" ? f.type : null);
  set("amen", f.amen.length ? f.amen.join(",") : null);
  set("max", f.maxPrice > 0 ? String(f.maxPrice) : null);
  set("fav", f.fav ? "1" : null);
  set("sort", f.sort !== "price" ? f.sort : null);
  const qs = q.toString();
  const url = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
  if (url !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", url);
  try {
    sessionStorage.setItem(lastKey(window.location.pathname), qs);
  } catch {}
}

// The last search on a town page, e.g. "guests=2&amen=wifi" for /tonight/manali; guests can be overridden
export function lastSearch(path: string, guests?: number): string {
  let qs = "";
  try {
    qs = sessionStorage.getItem(lastKey(path)) ?? "";
  } catch {}
  const q = new URLSearchParams(qs);
  if (guests !== undefined) {
    if (guests > 1) q.set("guests", String(guests));
    else q.delete("guests");
  }
  const out = q.toString();
  return out ? `?${out}` : "";
}
