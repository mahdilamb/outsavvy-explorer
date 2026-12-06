"use client";

import { useEffect, useState } from "react";
import type { Filters } from "@/lib/types";

interface DayPagerProps {
  filters: Filters;
  onSetRange: (from: number, to: number) => void;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
/** December 2026: the 6th is a Sunday. */
const weekdayOf = (day: number): string => WEEKDAYS[(day + 1) % 7];
const TODAY = 5; // demo window starts Dec 5
const LAST_DAY = 31;

/**
 * The bottom pager: `« ‹ 6 7 8 9 10 11 12 › »`.
 * Click a day = single day; click-and-drag = date range, which can extend
 * across weeks by brushing the ‹/› arrows mid-drag. «/» jump to the first
 * and last day of the selection.
 */
export function DayPager({ filters, onSetRange }: DayPagerProps) {
  const maxWeek = Math.floor((LAST_DAY - TODAY) / 7);
  const [week, setWeek] = useState(0);
  const [dragFrom, setDragFrom] = useState<number | null>(null);

  // Releasing the pointer anywhere commits the drag.
  useEffect(() => {
    if (dragFrom === null) return;
    const commit = (): void => setDragFrom(null);
    window.addEventListener("mouseup", commit);
    return () => window.removeEventListener("mouseup", commit);
  }, [dragFrom]);

  const start = TODAY + week * 7;
  const days: number[] = [];
  for (let day = start; day < start + 7 && day <= LAST_DAY; day++) days.push(day);

  const weekOf = (day: number): number => Math.max(0, Math.min(maxWeek, Math.floor((day - TODAY) / 7)));
  const select = (day: number): void =>
    onSetRange(Math.min(dragFrom ?? day, day), Math.max(dragFrom ?? day, day));

  return (
    <div className="days">
      <button
        className="nav"
        aria-label="Jump to selection start"
        disabled={week === weekOf(filters.from)}
        onClick={() => setWeek(weekOf(filters.from))}
        onMouseEnter={() => {
          if (dragFrom !== null) setWeek(weekOf(filters.from));
        }}
      >
        «
      </button>
      <button
        className="nav"
        aria-label="Previous week"
        disabled={week === 0}
        onClick={() => setWeek((w) => w - 1)}
        onMouseEnter={() => {
          if (dragFrom !== null && week > 0) setWeek((w) => w - 1);
        }}
      >
        ‹
      </button>
      <div className="nums">
        {days.map((day) => (
          <button
            key={day}
            className={day >= filters.from && day <= filters.to ? "on" : ""}
            onMouseDown={(e) => {
              e.preventDefault();
              setDragFrom(day);
              onSetRange(day, day);
            }}
            onMouseEnter={() => {
              if (dragFrom !== null) select(day);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSetRange(day, day);
              }
            }}
          >
            <small>{weekdayOf(day)}</small>
            <b>{day}</b>
          </button>
        ))}
      </div>
      <button
        className="nav"
        aria-label="Next week"
        disabled={week === maxWeek}
        onClick={() => setWeek((w) => w + 1)}
        onMouseEnter={() => {
          if (dragFrom !== null && week < maxWeek) setWeek((w) => w + 1);
        }}
      >
        ›
      </button>
      <button
        className="nav"
        aria-label="Jump to selection end"
        disabled={week === weekOf(filters.to)}
        onClick={() => setWeek(weekOf(filters.to))}
        onMouseEnter={() => {
          if (dragFrom !== null) setWeek(weekOf(filters.to));
        }}
      >
        »
      </button>
    </div>
  );
}
