"use client";

import { useEffect, useState } from "react";
import { addDays, dayOfMonth, weekdayShort, type IsoDate } from "@/lib/dates";
import type { Filters } from "@/lib/types";

interface DayPagerProps {
  filters: Filters;
  onSetRange: (from: IsoDate, to: IsoDate) => void;
}

const WINDOW_DAYS = 7;

/**
 * The bottom pager: `« ‹ [7 day buttons] › »`.
 * Click a day = single day; click-and-drag = date range, extendable across
 * pages by brushing ‹/› mid-drag. The chevrons shift the selection:
 * ‹/› move it by one day, «/» by one week — the window follows.
 * The window itself pages freely in 7-day steps, past and future.
 */
export function DayPager({ filters, onSetRange }: DayPagerProps) {
  const [windowStart, setWindowStart] = useState<IsoDate>(() => filters.from);

  // Follow the selection when it moves outside the visible window
  // (hash edits, sidebar changes, shifts).
  useEffect(() => {
    const windowEnd = addDays(windowStart, WINDOW_DAYS - 1);
    if (filters.from < windowStart || filters.from > windowEnd) {
      setWindowStart(filters.from);
    }
  }, [filters.from, windowStart]);

  const [dragFrom, setDragFrom] = useState<IsoDate | null>(null);

  // Releasing the pointer anywhere commits the drag.
  useEffect(() => {
    if (dragFrom === null) return;
    const commit = (): void => setDragFrom(null);
    window.addEventListener("mouseup", commit);
    return () => window.removeEventListener("mouseup", commit);
  }, [dragFrom]);

  const days: IsoDate[] = Array.from({ length: WINDOW_DAYS }, (_, i) => addDays(windowStart, i));

  const select = (date: IsoDate): void =>
    onSetRange(
      dragFrom !== null && dragFrom < date ? dragFrom : date,
      dragFrom !== null && dragFrom > date ? dragFrom : date,
    );

  /** Move the whole selection by `delta` days; window follows the new start. */
  const shift = (delta: number): void => {
    const from = addDays(filters.from, delta);
    const to = addDays(filters.to, delta);
    onSetRange(from, to);
    setWindowStart(from);
  };

  const page = (delta: number): void => setWindowStart((current) => addDays(current, delta));

  return (
    <div className="days">
      <button
        className="nav"
        aria-label="Selection back one week"
        onClick={() => shift(-7)}
        onMouseEnter={() => {
          if (dragFrom !== null) page(-7);
        }}
      >
        «
      </button>
      <button
        className="nav"
        aria-label="Selection back one day"
        onClick={() => shift(-1)}
        onMouseEnter={() => {
          if (dragFrom !== null) page(-1);
        }}
      >
        ‹
      </button>
      <div className="nums">
        {days.map((date) => (
          <button
            key={date}
            className={date >= filters.from && date <= filters.to ? "on" : ""}
            title={date}
            onMouseDown={(e) => {
              e.preventDefault();
              setDragFrom(date);
              onSetRange(date, date);
            }}
            onMouseEnter={() => {
              if (dragFrom !== null) select(date);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSetRange(date, date);
              }
            }}
          >
            <small>{weekdayShort(date)}</small>
            <b>{dayOfMonth(date)}</b>
          </button>
        ))}
      </div>
      <button
        className="nav"
        aria-label="Selection forward one day"
        onClick={() => shift(1)}
        onMouseEnter={() => {
          if (dragFrom !== null) page(1);
        }}
      >
        ›
      </button>
      <button
        className="nav"
        aria-label="Selection forward one week"
        onClick={() => shift(7)}
        onMouseEnter={() => {
          if (dragFrom !== null) page(7);
        }}
      >
        »
      </button>
    </div>
  );
}
