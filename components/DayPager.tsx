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
 * The bottom pager: `Today | ‹ 6 7 8 9 10 11 12 ›`.
 * Click a day = single day; click-and-drag = date range, which can extend
 * across weeks by brushing the ‹/› arrows mid-drag.
 */
export function DayPager({ filters, onSetRange }: DayPagerProps) {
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

  const select = (day: number): void =>
    onSetRange(Math.min(dragFrom ?? day, day), Math.max(dragFrom ?? day, day));
  const isToday = filters.from === filters.to && filters.from === TODAY;

  return (
    <div className="days">
      <button className={`nav all${isToday ? " on" : ""}`} title="Show today's events" onClick={() => onSetRange(TODAY, TODAY)}>
        Today
      </button>
      <span className="sep" />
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
        disabled={start + 7 > LAST_DAY}
        onClick={() => setWeek((w) => w + 1)}
        onMouseEnter={() => {
          if (dragFrom !== null) setWeek((w) => w + 1);
        }}
      >
        ›
      </button>
    </div>
  );
}
