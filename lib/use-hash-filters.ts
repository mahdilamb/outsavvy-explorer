"use client";

import { useCallback, useEffect, useState } from "react";
import { defaultFilters, filtersToHash, hashToFilters } from "./filters";
import type { Filters } from "./types";

/**
 * Filters persisted in the URL hash.
 * - app-driven changes  → history.replaceState (no history spam)
 * - manual hash edits / back-forward navigation → hashchange listener
 */
export function useHashFilters(today: number): {
  filters: Filters;
  update: (patch: Partial<Filters> | ((current: Filters) => Partial<Filters>)) => void;
} {
  const [filters, setFilters] = useState<Filters>(defaultFilters(today));

  // Hydration-safe: read the URL hash after mount, then follow hash changes.
  useEffect(() => {
    const parsed = hashToFilters(window.location.hash);
    if (parsed) setFilters(parsed);
    const onHashChange = () => {
      const next = hashToFilters(window.location.hash);
      if (next) setFilters(next);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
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
