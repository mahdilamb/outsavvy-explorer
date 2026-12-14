"use client";

import { useCallback, useEffect, useState } from "react";
import { defaultFilters, filtersToHash, hashToFilters } from "./filters";
import { todayIso } from "./dates";
import type { Filters } from "./types";

/**
 * Filters persisted in the URL hash.
 * - app-driven changes  → history.replaceState (no history spam)
 * - manual hash edits / back-forward navigation → hashchange listener
 * - a hash without a usable date is redirected to today's default range
 */
export function useHashFilters(): {
  filters: Filters;
  update: (patch: Partial<Filters> | ((current: Filters) => Partial<Filters>)) => void;
} {
  const [filters, setFilters] = useState<Filters>(() => defaultFilters(todayIso()));

  // Hydration-safe: read the URL hash after mount. If there is no valid date
  // in the hash, redirect the URL to the default (today-anchored) range.
  useEffect(() => {
    const sync = (): void => {
      const parsed = hashToFilters(window.location.hash);
      if (parsed) {
        setFilters(parsed);
      } else {
        history.replaceState(null, "", filtersToHash(defaultFilters(todayIso())));
        setFilters(defaultFilters(todayIso()));
      }
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const update = useCallback(
    (patch: Partial<Filters> | ((current: Filters) => Partial<Filters>)) => {
      setFilters((current) => {
        const next = { ...current, ...(typeof patch === "function" ? patch(current) : patch) };
        history.replaceState(null, "", filtersToHash(next));
        return next;
      });
    },
    [],
  );

  return { filters, update };
}
