import fs from "node:fs/promises";
import path from "node:path";
import { geocodeEvents } from "./geocode";
import { MOCK_EVENTS } from "./mock-events";
import { scrapeOutsavvyEvents } from "./scraper";
import type { EventItem } from "./types";

export type BuildSource = "outsavvy" | "mock";

export interface BuildEvents {
  events: EventItem[];
  source: BuildSource;
}

const SNAPSHOT_PATH = path.join(process.cwd(), "data", "events-snapshot.json");

/**
 * Builds are network-free: they read the committed, already-geocoded snapshot
 * produced by `npm run snapshot`. No snapshot → bundled mock dataset.
 * Set EVENTS_FRESH=1 for a live scrape during build (data only, no geocoding).
 */
export async function getBuildEvents(): Promise<BuildEvents> {
  try {
    const snapshot = JSON.parse(await fs.readFile(SNAPSHOT_PATH, "utf8")) as EventItem[];
    if (Array.isArray(snapshot) && snapshot.length > 0) {
      console.log(`[events] snapshot feed: ${snapshot.length} events`);
      return { events: snapshot, source: "outsavvy" };
    }
  } catch {
    // no snapshot
  }

  if (process.env.EVENTS_FRESH) {
    try {
      const { events } = await scrapeOutsavvyEvents();
      if (events.length > 0) {
        console.log(`[events] EVENTS_FRESH live scrape: ${events.length} events`);
        return { events, source: "outsavvy" };
      }
    } catch (error) {
      console.warn("[events] live scrape failed:", describe(error));
    }
  }

  console.warn("[events] no snapshot — using bundled mock dataset");
  return { events: MOCK_EVENTS, source: "mock" };
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message.slice(0, 120) : String(error);
}

