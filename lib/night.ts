// A "night" runs from the evening until 6 AM the next morning (hotel style).
// So at 1:30 AM on 2 Dec it is still the "night of 1 Dec".
const CUTOFF_HOURS = 6;

// Which night is it right now? e.g. "2026-12-01"
export function nightDate(): string {
  const shifted = new Date(Date.now() - CUTOFF_HOURS * 60 * 60 * 1000);
  return shifted.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

// "2026-12-01" -> { checkIn: "1 Dec", checkOut: "2 Dec" }
export function stayDates(night: string) {
  const [y, m, d] = night.split("-").map(Number);
  const fmt = (day: number) =>
    new Date(Date.UTC(y, m - 1, day)).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  return { checkIn: fmt(d), checkOut: fmt(d + 1) };
}
// Today's calendar date in India, e.g. "2026-12-06" (call only in effects/handlers)
export function todayDate(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

// Has this deal's latest check-in time already passed? e.g. ("11:00 PM", "2026-12-01")
// PM times are on the night's date; AM times (12–5 AM) are the next morning. Call only in effects/handlers.
export function checkinPassed(latest: string | null | undefined, night: string): boolean {
  const m = (latest ?? "").match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return false;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  const [y, mo, d] = night.split("-").map(Number);
  const day = h < 6 ? d + 1 : d; // early-morning check-in belongs to the next calendar day
  const deadlineUtc = Date.UTC(y, mo - 1, day, h, Number(m[2])) - 5.5 * 3600_000; // IST → UTC
  return Date.now() > deadlineUtc;
}
