// Shared search helpers: guests and the "open search" event
import { savedCategory } from "@/lib/categories";
export type Guests = { adults: number; children: number; infants: number; pets: number };

export const NO_GUESTS: Guests = { adults: 0, children: 0, infants: 0, pets: 0 };

export const guestCount = (g: Guests) => g.adults + g.children;

export function guestLabel(g: Guests) {
  const n = guestCount(g);
  if (n === 0) return "Add guests";
  let s = `${n} guest${n > 1 ? "s" : ""}`;
  if (g.infants) s += `, ${g.infants} infant${g.infants > 1 ? "s" : ""}`;
  if (g.pets) s += `, ${g.pets} pet${g.pets > 1 ? "s" : ""}`;
  return s;
}

// e.g. /tonight/manali?guests=2&pets=1
export function searchUrl(slug: string, g: Guests) {
  const q = new URLSearchParams();
  if (guestCount(g) > 1) q.set("guests", String(guestCount(g)));
  if (g.pets > 0) q.set("pets", "1");
  const type = savedCategory();
  if (type !== "all") q.set("type", type);
  const qs = q.toString();
  return `/tonight/${slug}${qs ? `?${qs}` : ""}`;
}

export const OPEN_SEARCH_EVENT = "fmr-open-search";
export function openSearch() {
  try {
    window.dispatchEvent(new Event(OPEN_SEARCH_EVENT));
  } catch {}
}

// e.g. /stays/manali?checkin=2026-12-12&checkout=2026-12-15&guests=2
export function staysUrl(slug: string, checkin: string, checkout: string, g: Guests) {
  const q = new URLSearchParams({ checkin, checkout });
  if (guestCount(g) > 1) q.set("guests", String(guestCount(g)));
  if (g.pets > 0) q.set("pets", "1");
  const type = savedCategory();
  if (type !== "all") q.set("type", type);
  return `/stays/${slug}?${q.toString()}`;
}
