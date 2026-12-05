/**
 * Build-time data generation: scrape OutSavvy (+ geocode venues), falling back
 * to the mock dataset, and write the payload the client fetches at runtime.
 * Wired as the `prebuild` npm script so `next build` always has fresh data.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { getBuildEvents } from "../lib/events";

const OUT = "public/data/events.json";

async function main(): Promise<void> {
  const { events, source } = await getBuildEvents();
  await mkdir("public/data", { recursive: true });
  await writeFile(OUT, JSON.stringify(events, null, events.length > 40 ? 0 : 2) + "\n");
  console.log(`[data] wrote ${events.length} events (${source}) -> ${OUT}`);
}

void main();
