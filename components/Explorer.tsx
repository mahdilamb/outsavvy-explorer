"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { DayPager } from "./DayPager";
import { FilterSidebar } from "./FilterSidebar";
import { applyFilters, defaultFilters } from "@/lib/filters";
import { loadEvents, type LoadedEvents } from "@/lib/load-events";
import { useHashFilters } from "@/lib/use-hash-filters";
import { todayIso } from "@/lib/dates";
import type { Category, EventItem, IsoDate, PriceBand } from "@/lib/types";

/** Leaflet needs `window` — load the map client-side only. */
const EventMap = dynamic(() => import("./EventMap"), {
  ssr: false,
  loading: () => <div id="map" className="map-loading" />,
});

interface ExplorerProps {
  /** Build-time dataset — the last-resort fallback if IDB is empty. */
  bundledEvents: EventItem[];
  bundledSource: string;
}

export default function Explorer({ bundledEvents, bundledSource }: ExplorerProps) {
  const { filters, update } = useHashFilters();
  const [loaded, setLoaded] = useState<LoadedEvents>({ events: bundledEvents, source: "bundled" });
  const [hydrating, setHydrating] = useState(true);
  const [locateSignal, setLocateSignal] = useState(0);

  // Hydrate: IndexedDB only — bundled dataset seeds the cache on first visit.
  useEffect(() => {
    let cancelled = false;
    void loadEvents(bundledEvents).then((result) => {
      if (cancelled) return;
      setLoaded(result);
      setHydrating(false);
    });
    return () => {
      cancelled = true;
    };
  }, [bundledEvents]);

  const filtered = useMemo(() => applyFilters(loaded.events, filters), [loaded.events, filters]);

  const rangeLabel =
    filters.from === filters.to ? filters.from : `${filters.from} → ${filters.to}`;
  const spanDays = Math.round(
    (new Date(`${filters.to}T12:00:00`).getTime() - new Date(`${filters.from}T12:00:00`).getTime()) /
      86_400_000,
  ) + 1;

  const setRange = (from: IsoDate, to: IsoDate): void =>
    update(from <= to ? { from, to } : { from: to, to: from });

  return (
    <>
      <button className="burger" onClick={() => document.querySelector("aside")?.classList.toggle("open")}>
        ☰ Filters
      </button>

      <FilterSidebar
        filters={filters}
        resultCount={filtered.length}
        dateLabel={`${rangeLabel} (${spanDays} day${spanDays === 1 ? "" : "s"})`}
        onSearch={(query) => update({ query })}
        onToggleCategory={(category: Category) =>
          update((current) => ({
            categories: current.categories.includes(category)
              ? current.categories.filter((c) => c !== category)
              : [...current.categories, category],
          }))
        }
        onPrice={(price: PriceBand) => update({ price })}
        onDateRange={setRange}
        onQuickRange={(days) => {
          const today = todayIso();
          setRange(days === 0 ? today : today, days === 0 ? today : addDaysFilter(today, days - 1));
        }}
        onClear={() => update(defaultFilters(todayIso()))}
      />

      <main>
        <EventMap events={filtered} locateSignal={locateSignal} />
        {hydrating && (
          <div className="loading-overlay" role="status">
            <div className="spinner" />
            <span>Loading events…</span>
          </div>
        )}
        {!hydrating && filtered.length === 0 && (
          <div className="loading-overlay muted" role="status">
            <span>No events match these filters</span>
          </div>
        )}
        <button className="locate" title="Find my location" onClick={() => setLocateSignal((n) => n + 1)}>
          ◎
        </button>
        <DayPager filters={filters} onSetRange={setRange} />
      </main>

      <div className="build-note">
        {loaded.source === "indexeddb"
          ? `Loaded from IndexedDB cache (saved ${new Date(loaded.cachedAt ?? 0).toLocaleString()})`
          : `First visit — caching the build dataset (${bundledSource}) in IndexedDB`}
      </div>
    </>
  );
}

function addDaysFilter(iso: IsoDate, days: number): IsoDate {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
