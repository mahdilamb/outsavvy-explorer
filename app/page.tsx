import Explorer from "@/components/Explorer";
import { getBuildEvents } from "@/lib/events";

/**
 * Server component — runs at build time only (the site is statically
 * exported for GitHub Pages). The scrape result is passed as the bundled
 * fallback dataset; the client layer (IndexedDB → events.json → this) decides
 * what to actually show.
 */
export default async function Home() {
  const { events, source } = await getBuildEvents();
  return <Explorer bundledEvents={events} bundledSource={source} />;
}
