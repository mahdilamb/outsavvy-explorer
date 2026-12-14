/**
 * Core domain types for OutSavvy Explorer.
 *
 * Events are scraped (or mocked) at build time and consumed statically,
 * so everything here is JSON-serialisable.
 */

/** An event date, e.g. "2026-12-14" (ISO, local-time semantics). */
export type IsoDate = string;

export const CATEGORIES = [
  "Drag",
  "Club Night",
  "Pride",
  "Workshop",
  "Charity",
  "Social",
  "Online",
] as const;

export type Category = (typeof CATEGORIES)[number];

/** Price filter segments shown in the sidebar. */
export type PriceBand = "any" | "free" | "mid" | "high";

export interface EventItem {
  /** Stable identifier — the OutSavvy numeric event id when scraped. */
  id: string;
  title: string;
  /** Absolute URL to the event page on outsavvy.com. */
  url: string;
  category: Category;
  /** Human label, e.g. "Sat 6 Dec · 10pm–4am". */
  dateLabel: string;
  /** ISO date (YYYY-MM-DD) of the event's first listed date. */
  date: IsoDate;
  venue: string;
  city: string;
  /** Map coordinates; null until geocoded (pin skipped until then). */
  lat: number | null;
  lng: number | null;
  /** Human label, e.g. "£15–£20" or "FREE" or "PWYC–£15". */
  priceLabel: string;
  /** True when entry is free or pay-what-you-can. */
  isFree: boolean;
  /** Derived numeric price range in £, for price-band filtering. */
  minPrice: number;
  maxPrice: number;
  imageUrl: string | null;
}

export interface Filters {
  /** Inclusive date range (ISO). */
  from: IsoDate;
  to: IsoDate;
  /** Empty list = no category filter. */
  categories: Category[];
  price: PriceBand;
  /** Free-text filter over title, venue and category; empty = no filter. */
  query: string;
}

/** Where the events payload came from, surfaced in the UI footer. */
export type EventSource = "indexeddb" | "bundled";
