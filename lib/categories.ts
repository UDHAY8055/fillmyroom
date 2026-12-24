export const CATEGORY_EVENT = "fmr-category";
const CATEGORY_KEY = "fmr_category";

// The category picked in the header (Rooms, Villas…), remembered for this visit so searches keep it
export function saveCategory(v: string) {
  try {
    if (v === "all") sessionStorage.removeItem(CATEGORY_KEY);
    else sessionStorage.setItem(CATEGORY_KEY, v);
  } catch {}
}
export function savedCategory(): string {
  try {
    return sessionStorage.getItem(CATEGORY_KEY) ?? "all";
  } catch {
    return "all";
  }
}

export const CATEGORIES = [
  { value: "all", label: "All", emoji: "🌍" },
  { value: "room", label: "Rooms", emoji: "🛏️" },
  { value: "homestay", label: "Homestays", emoji: "🏡" },
  { value: "farmhouse", label: "Farmhouses", emoji: "🌾" },
  { value: "villa", label: "Villas", emoji: "🏰" },
];
