// Shared look-and-feel helpers for listings

export const TYPE_STYLE: Record<string, { emoji: string; label: string; from: string; to: string }> = {
  room: { emoji: "🛏️", label: "Room", from: "#D9B39A", to: "#A65A35" },
  homestay: { emoji: "🏡", label: "Homestay", from: "#C9B48F", to: "#7A6142" },
  farmhouse: { emoji: "🌾", label: "Farmhouse", from: "#A9B88A", to: "#5E7044" },
  villa: { emoji: "🏰", label: "Villa", from: "#B9A6C2", to: "#6B5A78" },
};

export const typeStyle = (t: string) => TYPE_STYLE[t] ?? TYPE_STYLE.room;

export const rupees = (n: number) => "₹" + Number(n).toLocaleString("en-IN");

export const discount = (price: number, normal: number) =>
  normal > 0 ? Math.round((1 - price / normal) * 100) : 0;

export const isWholePlace = (t: string) => t === "farmhouse" || t === "villa";
