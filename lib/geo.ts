import { REGIONS } from "@/lib/regions";

// Approximate coordinates [lat, lng] for every place (a few km off is fine)
export const COORDS: Record<string, [number, number]> = Object.fromEntries(
  REGIONS.flatMap(([, districts]) => districts.flatMap(([, places]) => places.map(([n, lat, lng]) => [n, [lat, lng]])))
);

// Distance in km between two points
export function km(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Map pin for a listing. Listings don't store exact coordinates yet, so each one gets a
// steady spot within ~2 km of its town centre (same id → same spot every time).
export function pinFor(id: string, town: string): [number, number] | null {
  const c = COORDS[town];
  if (!c) return null;
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const angle = ((h % 1000) / 1000) * 2 * Math.PI;
  const r = 0.004 + (((h >>> 10) % 1000) / 1000) * 0.012;
  return [c[0] + r * Math.sin(angle), c[1] + r * Math.cos(angle) * 1.15];
}
