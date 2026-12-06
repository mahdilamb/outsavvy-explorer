/**
 * One deliberate data pull:
 *   1. scrape OutSavvy listings,
 *   2. geocode distinct venues (Photon, then Nominatim), growing the
 *      committed cache by a polite budget per run,
 *   3. write the fully geocoded snapshot used by `next build` —
 *      which therefore performs NO network requests of its own.
 *
 * Refresh with `npm run snapshot`. Builds read data/events-snapshot.json
 * as-is; delete it to fall back to the mock dataset.
 */
import { mkdir, writeFile } from "node:fs/promises";
import https from "node:https";
import { fillEventCoords } from "../lib/coords";
import { geocodeEvents } from "../lib/geocode";
import { scrapeOutsavvyEvents } from "../lib/scraper";
import type { EventItem } from "../lib/types";

const ROOT = process.cwd();
const OUT = `${ROOT}/data/events-snapshot.json`;

function checkNominatim(): Promise<{ status: number | string; body: string }> {
  return new Promise((resolve) => {
    const url = "https://nominatim.openstreetmap.org/search?q=London&format=jsonv2&limit=1";
    https
      .get(url, { headers: { "User-Agent": "OutSavvyExplorer/0.1" } }, (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () =>
          resolve({
            status: res.statusCode ?? 0,
            body: Buffer.concat(chunks).toString("utf8").slice(0, 60),
          }),
        );
      })
      .on("error", (error) => resolve({ status: "ERR", body: error.message }));
  });
}

async function main(): Promise<void> {
  const [result, nominatim] = await Promise.all([scrapeOutsavvyEvents(), checkNominatim()]);
  console.log(`[snapshot] scraped ${result.events.length} events (skipped ${result.skipped})`);
  console.log(
    `[snapshot] nominatim status: ${nominatim.status} ${nominatim.status === 200 ? "OK" : "blocked — photon only"}`,
  );

  // Exact coordinates from the event pages (cached per event id);
  // venue-name geocoding only as fallback for pages without coords.
  const withPageCoords = await fillEventCoords(result.events as EventItem[]);
  const geocoded = await geocodeEvents(withPageCoords);
  const withCoords = geocoded.filter((event) => event.lat !== null).length;

  await mkdir(`${ROOT}/data`, { recursive: true });
  await writeFile(OUT, JSON.stringify(geocoded) + "\n");
  console.log(
    `[snapshot] wrote ${OUT}: ${geocoded.length} events, ${withCoords} geocoded (cache grows across runs)`,
  );
}

void main();
