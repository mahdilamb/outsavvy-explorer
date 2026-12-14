/** Minimal local-time ISO date (YYYY-MM-DD) helpers — no DST surprises. */

export type IsoDate = string;

export function todayIso(): IsoDate {
  return toIso(new Date());
}

export function toIso(date: Date): IsoDate {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseIso(iso: IsoDate): Date | null {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function isValidIso(value: string): value is IsoDate {
  return parseIso(value) !== null;
}

export function addDays(iso: IsoDate, days: number): IsoDate {
  const date = parseIso(iso);
  if (!date) return iso;
  date.setDate(date.getDate() + days);
  return toIso(date);
}

/** ISO strings sort lexicographically, but this reads better at call sites. */
export function isBefore(a: IsoDate, b: IsoDate): boolean {
  return a < b;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function weekdayShort(iso: IsoDate): string {
  const date = parseIso(iso);
  return date ? WEEKDAYS[date.getDay()] : "";
}

export function dayOfMonth(iso: IsoDate): string {
  const date = parseIso(iso);
  return date ? String(date.getDate()) : "";
}
