// Simple date helpers using "YYYY-MM-DD" strings (no time zones involved)

export function toUTC(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function ymd(dt: Date): string {
  return dt.toISOString().slice(0, 10);
}

export function addDays(day: string, n: number): string {
  const dt = toUTC(day);
  dt.setUTCDate(dt.getUTCDate() + n);
  return ymd(dt);
}

export function nightsBetween(a: string, b: string): number {
  return Math.round((toUTC(b).getTime() - toUTC(a).getTime()) / 86400000);
}

export function nightsList(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d < end; d = addDays(d, 1)) out.push(d);
  return out;
}

export function fmtDay(day: string, withWeekday = false): string {
  return toUTC(day).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    ...(withWeekday ? { weekday: "short" as const } : {}),
    timeZone: "UTC",
  });
}

export function fmtRange(start: string, end: string): string {
  const a = toUTC(start);
  const b = toUTC(end);
  if (a.getUTCMonth() === b.getUTCMonth()) {
    return `${a.getUTCDate()}–${b.getUTCDate()} ${b.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" })}`;
  }
  return `${fmtDay(start)} – ${fmtDay(end)}`;
}

export const isDay = (s: string | null | undefined): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

// Days of a month in Sunday-first weeks (null = empty cell)
export function monthGrid(year: number, month: number): (string | null)[] {
  const first = new Date(Date.UTC(year, month, 1));
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (string | null)[] = Array(first.getUTCDay()).fill(null);
  for (let d = 1; d <= days; d++) cells.push(ymd(new Date(Date.UTC(year, month, d))));
  return cells;
}

export function monthTitle(year: number, month: number): string {
  return new Date(Date.UTC(year, month, 1)).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}
