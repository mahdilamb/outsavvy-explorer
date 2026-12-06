import type { EventItem, Filters, PriceBand } from "./types";

/** The app opens showing the next two weeks from "today". */
export function defaultFilters(today: DayOfWindow): Filters {
  return { from: today, to: today + 13, categories: [], price: "any", query: "" };
}

/** In the demo window "today" is a December day-of-month. */
type DayOfWindow = number;

export const PRICE_BANDS: readonly PriceBand[] = ["any", "free", "mid", "high"];

export function isPriceBand(value: string | null): value is Exclude<PriceBand, "any"> {
  return value === "free" || value === "mid" || value === "high";
}

/** Lowest and highest ticket price in £, derived from the label. */
export function priceRange(event: Pick<EventItem, "priceLabel" | "isFree">): [number, number] {
  if (event.isFree) return [0, 0];
  const amounts = [...event.priceLabel.matchAll(/£\s*(\d+(?:\.\d+)?)/g)].map((m) => parseFloat(m[1]));
  if (/PWYC/i.test(event.priceLabel) && amounts.length > 0) amounts.unshift(0);
  if (amounts.length === 0) return [0, 0];
  return [Math.min(...amounts), Math.max(...amounts)];
}

function matchesPriceBand(event: EventItem, price: PriceBand): boolean {
  if (price === "any") return true;
  const [min, max] = priceRange(event);
  if (price === "free") return min === 0;
  if (price === "mid") return min > 0 && max <= 30;
  return max > 30; // "high"
}

export function applyFilters(events: EventItem[], filters: Filters): EventItem[] {
  const categories = new Set(filters.categories);
  const query = filters.query.trim().toLowerCase();
  return events.filter(
    (event) =>
      event.day >= filters.from &&
      event.day <= filters.to &&
      (categories.size === 0 || categories.has(event.category)) &&
      matchesPriceBand(event, filters.price) &&
      (query === "" ||
        event.title.toLowerCase().includes(query) ||
        event.venue.toLowerCase().includes(query) ||
        event.category.toLowerCase().includes(query)),
  );
}

/** Serialize filters to a URL hash fragment, e.g. "#d=5-18&c=Drag,Social&p=free&q=yoga". */
export function filtersToHash(filters: Filters): string {
  const range = filters.from === filters.to ? String(filters.from) : `${filters.from}-${filters.to}`;
  const parts = [`d=${range}`];
  if (filters.categories.length > 0) {
    parts.push(`c=${filters.categories.map(encodeURIComponent).join(",")}`);
  }
  if (filters.price !== "any") parts.push(`p=${filters.price}`);
  if (filters.query.trim() !== "") parts.push(`q=${encodeURIComponent(filters.query.trim())}`);
  return `#${parts.join("&")}`;
}

/** Parse filters from a hash fragment, ignoring anything invalid. */
export function hashToFilters(hash: string): Filters | null {
  if (!hash.startsWith("#") || hash.length < 3) return null;
  const params = new URLSearchParams(hash.slice(1));

  const range = (params.get("d") ?? "").split("-").map(Number);
  const [rawFrom, rawTo] = range;
  if (!Number.isInteger(rawFrom) || rawFrom < 1 || rawFrom > 31) return null;
  const from = rawFrom;
  const to = Number.isInteger(rawTo) && rawTo >= from && rawTo <= 31 ? rawTo : from;

  const categories = (params.get("c") ?? "")
    .split(",")
    .filter(Boolean)
    .map(decodeURIComponent)
    .filter((value): value is Filters["categories"][number] =>
      CATEGORIES_GUARD(value),
    );

  const priceParam = params.get("p");
  const price: PriceBand = isPriceBand(priceParam) ? priceParam : "any";

  return { from, to, categories, price, query: params.get("q") ?? "" };
}

const KNOWN_CATEGORIES = new Set<string>([
  "Drag",
  "Club Night",
  "Pride",
  "Workshop",
  "Charity",
  "Social",
  "Online",
]);

function CATEGORIES_GUARD(value: string): value is Filters["categories"][number] {
  return KNOWN_CATEGORIES.has(value);
}
