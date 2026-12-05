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
 * Assemble the event dataset at build time:
 *   1. scrape the public OutSavvy listings (+ geocode venues),
 *   2. fall back to the bundled mock set if the scrape fails,
 *      merging in any mock events not already present so the demo map
 *      still has venue clusters to show.
 */
export async function getBuildEvents(): Promise<BuildEvents> {
  try {
    const { events } = await scrapeOutsavvyEvents();
    if (events.length === 0) throw new Error("scrape returned no events");
    const geocoded = await geocodeEvents(events);
    return { events: geocoded, source: "outsavvy" };
  } catch (error) {
    console.warn("[events] falling back to mock data:", describe(error));
    return { events: MOCK_EVENTS, source: "mock" };
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
