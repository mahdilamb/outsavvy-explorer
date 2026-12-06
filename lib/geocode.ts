import fs from "node:fs/promises";
import https from "node:https";
import path from "node:path";
import type { EventItem } from "../lib/types";

interface GeocodeHit {
  lat: number;
  lng: number;
}

const PHOTON_URL = "https://photon.komoot.io/api";
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
/** Local dev cache — gitignored on purpose:
 *  `npm run snapshot` geocodes new venues once and stores them here so repeat
 *  pulls don't re-request anything from Nominatim/Photon. Builds never touch
 *  it: they read the already-geocoded data/events-snapshot.json. */
const CACHE_PATH = path.join(process.cwd(), "data", "geocache.json");
const MIN_DELAY_MS = 1_100; // Nominatim usage policy: max 1 request/second
/** Snapshot runs are deliberate and user-triggered, so a bigger pass budget is fine. */
const MAX_NEW_LOOKUPS = 150; // remaining misses are picked up by the next `npm run snapshot`

/** node:https GET, bypassing Next's patched global fetch (see lib/scraper.ts). */
function httpsGetJson(url: string, headers: Record<string, string>): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const request = https.get(url, { headers }, (response) => {
      const chunks: Buffer[] = [];
      response.on("data", (chunk: Buffer) => chunks.push(chunk));
      response.on("end", () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
        } catch (error) {
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      });
    });
    request.on("error", reject);
  });
}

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

async function lookupPhoton(venue: string): Promise<GeocodeHit | null> {
  const params = new URLSearchParams({
    q: `${venue}, United Kingdom`,
    limit: "1",
    lang: "en",
  });
  try {
    const response = await httpsGetJson(`${PHOTON_URL}?${params}`, {
      "User-Agent": "OutSavvyExplorer/0.1 (build-time geocoding)",
    }) as {
      features?: Array<{
        geometry?: { coordinates?: [number, number] };
        properties?: Record<string, string | undefined>;
      }>;
    };
    const feature = response.features?.[0];
    const coordinates = feature?.geometry?.coordinates;
    if (!coordinates) return null;
    if (!plausibleMatch(venue, feature.properties ?? {})) return null;
    return { lat: coordinates[1], lng: coordinates[0] }; // GeoJSON order: [lng, lat]
  } catch (error) {
    console.warn(`[geocode] photon failed for "${venue}":`, describe(error));
    return null;
  }
}

const STOP_WORDS = new Set(["the", "and", "of", "a", "in", "at", "london", "uk"]);

/**
 * Photon matches fuzzily ("COVEN" → "Covent Garden"); reject results whose
 * text doesn't share at least one distinctive word with the venue name,
 * otherwise pins drift to wrong places.
 */
function plausibleMatch(venue: string, properties: Record<string, string | undefined>): boolean {
  const venueTokens = tokens(venue);
  if (venueTokens.size === 0) return true;
  const resultText = tokens(
    [properties.name, properties.street, properties.district, properties.city, properties.county]
      .filter(Boolean)
      .join(" "),
  );
  for (const token of venueTokens) {
    if (resultText.has(token)) return true;
  }
  return false;
}

function tokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9']+/)
      .filter((t) => t.length >= 3 && !STOP_WORDS.has(t)),
  );
}

async function lookupNominatim(venue: string): Promise<GeocodeHit | null> {
  const params = new URLSearchParams({
    q: `${venue}, United Kingdom`,
    format: "jsonv2",
    limit: "1",
    countrycodes: "gb",
  });
  try {
    const hits = await httpsGetJson(`${NOMINATIM_URL}?${params}`, {
      "User-Agent": "OutSavvyExplorer/0.1 (build-time geocoding)",
    }) as Array<{ lat: string; lon: string }>;
    const first = hits[0];
    if (!first) return null;
    return { lat: Number(first.lat), lng: Number(first.lon) };
  } catch (error) {
    console.warn(`[geocode] lookup failed for "${venue}":`, describe(error));
    return null;
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message.slice(0, 120) : String(error);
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
    // Nominatim primary (verified unblocked), Photon fallback.
    const hit = (await lookupNominatim(venue)) ?? (await lookupPhoton(venue));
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
