import fs from "node:fs/promises";
import path from "node:path";
import type { EventItem } from "../lib/types";

interface GeocodeHit {
  lat: number;
  lng: number;
}

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
/** Committed to the repo so repeated builds reuse (and grow) the cache. */
const CACHE_PATH = path.join(process.cwd(), "data", "geocache.json");
const MIN_DELAY_MS = 1_100; // Nominatim usage policy: max 1 request/second
const MAX_NEW_LOOKUPS = 60; // keep builds bounded; misses are retried next build

async function loadCache(): Promise<Map<string, GeocodeHit>> {
  try {
    const raw = JSON.parse(await fs.readFile(CACHE_PATH, "utf8")) as Record<string, GeocodeHit>;
    return new Map(Object.entries(raw));
  } catch {
    return new Map();
  }
}

async function saveCache(cache: Map<string, GeocodeHit>): Promise<void> {
  await fs.mkdir(path.dirname(CACHE_PATH), { recursive: true });
  const sorted = Object.fromEntries([...cache.entries()].sort(([a], [b]) => a.localeCompare(b)));
  await fs.writeFile(CACHE_PATH, JSON.stringify(sorted, null, 2) + "\n");
}

async function lookupNominatim(venue: string): Promise<GeocodeHit | null> {
  const params = new URLSearchParams({
    q: `${venue}, United Kingdom`,
    format: "jsonv2",
    limit: "1",
    countrycodes: "gb",
  });
  const response = await fetch(`${NOMINATIM_URL}?${params}`, {
    headers: { "User-Agent": "OutSavvyExplorer/0.1 (build-time geocoding)" },
  });
  if (!response.ok) return null;
  const hits = (await response.json()) as Array<{ lat: string; lon: string }>;
  const first = hits[0];
  if (!first) return null;
  return { lat: Number(first.lat), lng: Number(first.lon) };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Fill in lat/lng for events by geocoding distinct venue names via Nominatim.
 * Results are cached on disk so successive builds stay fast and polite.
 */
export async function geocodeEvents(events: EventItem[]): Promise<EventItem[]> {
  const cache = await loadCache();
  const missing = [...new Set(events.filter((e) => e.lat === null).map((e) => e.venue))].filter(
    (venue) => !cache.has(venue),
  );

  let budget = MAX_NEW_LOOKUPS;
  for (const venue of missing.slice(0, MAX_NEW_LOOKUPS)) {
    const hit = await lookupNominatim(venue);
    if (hit) cache.set(venue, hit);
    budget -= 1;
    if (budget > 0) await sleep(MIN_DELAY_MS);
  }
  await saveCache(cache);

  return events.map((event) => {
    const hit = cache.get(event.venue);
    return hit ? { ...event, lat: hit.lat, lng: hit.lng } : event;
  });
}
