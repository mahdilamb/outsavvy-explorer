import { fillEventCoords } from "./coords";
import { geocodeEvents } from "./geocode";
import { MOCK_EVENTS } from "./mock-events";
import { scrapeOutsavvyEvents } from "./scraper";
import type { EventItem } from "./types";

export type BuildSource = "outsavvy" | "mock";

export interface BuildEvents {
  events: EventItem[];
  source: BuildSource;
}

/**
 * Fetch the event dataset at build time (the only network step):
 *   1. scrape the OutSavvy listings,
 *   2. fill exact coordinates from the event pages (cached per event id in
 *      a gitignored local cache, so repeat builds only fetch new events),
 *   3. venue-name geocoding only as a fallback for pages without coords.
 * Falls back to the bundled mock set if the scrape fails entirely.
 *
 * The result ships inside the JS bundle; the client caches it in IndexedDB
 * (see lib/load-events.ts) — there is no snapshot file or runtime API.
 */
export async function getBuildEvents(): Promise<BuildEvents> {
  const attempts = 3;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const { events } = await scrapeOutsavvyEvents();
      if (events.length === 0) throw new Error("scrape returned no events");

      let withCoords = events;
      try {
        withCoords = await fillEventCoords(events);
      } catch (error) {
        console.warn("[coords] failed, continuing without page coordinates:", describe(error));
      }
      let geocoded = withCoords;
      try {
        geocoded = await geocodeEvents(withCoords);
      } catch (error) {
        console.warn("[geocode] failed, continuing without fallback coordinates:", describe(error));
      }

      return { events: geocoded, source: "outsavvy" };
    } catch (error) {
      if (attempt === attempts) {
        console.warn(`[events] scrape failed ${attempts}×, falling back to mock data:`, describe(error));
        return { events: MOCK_EVENTS, source: "mock" };
      }
      console.warn(`[events] scrape attempt ${attempt} failed (${describe(error)}), retrying…`);
      await new Promise((resolve) => setTimeout(resolve, 2_000 * attempt));
    }
  }
  return { events: MOCK_EVENTS, source: "mock" }; // unreachable
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message.slice(0, 120) : String(error);
}
