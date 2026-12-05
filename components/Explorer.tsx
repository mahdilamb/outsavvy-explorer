"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { DayPager } from "./DayPager";
import { FilterSidebar } from "./FilterSidebar";
import { applyFilters } from "@/lib/filters";
import { loadEvents, type LoadedEvents } from "@/lib/load-events";
import { useHashFilters } from "@/lib/use-hash-filters";
import type { Category, EventItem, PriceBand } from "@/lib/types";

/** Leaflet needs `window` — load the map client-side only. */
const EventMap = dynamic(() => import("./EventMap"), {
  ssr: false,
  loading: () => <div id="map" className="map-loading" />,
});

const TODAY = 5; // demo window: "today" is Dec 5

interface ExplorerProps {
  /** Build-time dataset — the last-resort fallback if IDB + network both miss. */
  bundledEvents: EventItem[];
  bundledSource: string;
}

export default function Explorer({ bundledEvents, bundledSource }: ExplorerProps) {
  const { filters, update } = useHashFilters(TODAY);
  const [loaded, setLoaded] = useState<LoadedEvents>({ events: bundledEvents, source: "network" });
  const [locateSignal, setLocateSignal] = useState(0);

  // Hydrate: IndexedDB → /data/events.json → bundled fallback.
  useEffect(() => {
    let cancelled = false;
    void loadEvents(bundledEvents).then((result) => {
      if (!cancelled) setLoaded(result);
    });
    return () => {
      cancelled = true;
    };
  }, [bundledEvents]);

  const filtered = useMemo(() => applyFilters(loaded.events, filters), [loaded.events, filters]);

  const rangeLabel =
    filters.from === filters.to
      ? filters.from === TODAY
        ? "today"
        : `day ${filters.from} Dec`
      : `Dec ${filters.from}–${filters.to}`;
  const span = filters.to - filters.from;

  return (
    <>
      <button className="burger" onClick={() => document.querySelector("aside")?.classList.toggle("open")}>
        ☰ Filters
      </button>

      <FilterSidebar
        filters={filters}
        resultCount={filtered.length}
        dateLabel={`${rangeLabel}${span ? ` (${span + 1} days)` : ""}`}
        onToggleCategory={(category: Category) =>
          update((current) => ({
            categories: current.categories.includes(category)
              ? current.categories.filter((c) => c !== category)
              : [...current.categories, category],
          }))
        }
        onPrice={(price: PriceBand) => update({ price })}
        onDateRange={(from, to) => update({ from, to })}
        onQuickRange={(days) => update({ from: TODAY, to: days === 0 ? TODAY : TODAY + days - 1 })}
        onClear={() => update({ from: TODAY, to: TODAY + 13, categories: [], price: "any" })}
      />

      <main>
        <EventMap events={filtered} locateSignal={locateSignal} />
        <button className="locate" title="Find my location" onClick={() => setLocateSignal((n) => n + 1)}>
          ◎
        </button>
        <DayPager filters={filters} onSetRange={(from, to) => update({ from, to })} />
      </main>

      <div className="build-note">
        {loaded.source === "indexeddb"
          ? `Loaded from IndexedDB cache (saved ${new Date(loaded.cachedAt ?? 0).toLocaleString()})`
          : loaded.source === "network"
            ? "Loaded from build dataset"
            : loaded.source === "bundled"
              ? `Offline — using bundled fallback (${bundledSource})`
              : ""}
      </div>
    </>
  );
}
