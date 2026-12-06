/**
 * Fill event coordinates from the event pages themselves (exact venue
 * lat/lng), cached per event id so repeat snapshot runs only fetch pages
 * for new events. Venue-name geocoding (Photon → Nominatim) remains as a
 * fallback for the rare page without coordinates.
 *
 * Local cache data/eventcoords.json is gitignored (same policy as the
 * geocache — see README "Dev mode").
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fetchEventPageCoords } from "./scraper";
import type { EventItem } from "./types";

const COORDS_CACHE_PATH = path.join(process.cwd(), "data", "eventcoords.json");
const PAGE_DELAY_MS = 400; // polite pace for outsavvy.com page fetches
const MAX_PAGE_FETCHES = 250; // bounds one snapshot run; the rest next run

type CoordsCache = Record<string, { lat: number; lng: number }>;

async function loadCache(): Promise<CoordsCache> {
  try {
    return JSON.parse(await fs.readFile(COORDS_CACHE_PATH, "utf8")) as CoordsCache;
  } catch {
    return {};
  }
}

async function saveCache(cache: CoordsCache): Promise<void> {
  await fs.mkdir(path.dirname(COORDS_CACHE_PATH), { recursive: true });
  const sorted: CoordsCache = {};
  for (const key of Object.keys(cache).sort()) sorted[key] = cache[key];
  await fs.writeFile(COORDS_CACHE_PATH, JSON.stringify(sorted, null, 2) + "\n");
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export async function fillEventCoords(events: EventItem[]): Promise<EventItem[]> {
  const cache = await loadCache();
  const missing = events.filter((event) => !(event.id in cache));

  let budget = MAX_PAGE_FETCHES;
  for (const event of missing) {
    if (budget <= 0) break;
    const coords = await fetchEventPageCoords(event.url);
    if (coords) cache[event.id] = coords;
    budget -= 1;
    if (budget > 0) await sleep(PAGE_DELAY_MS);
  }
  await saveCache(cache);

  return events.map((event) => {
    const coords = cache[event.id];
    return coords ? { ...event, lat: coords.lat, lng: coords.lng } : event;
  });
}
