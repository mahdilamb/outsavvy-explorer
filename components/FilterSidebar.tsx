"use client";

import { CATEGORIES, type Category, type Filters, type PriceBand } from "@/lib/types";

interface FilterSidebarProps {
  filters: Filters;
  resultCount: number;
  dateLabel: string;
  onSearch: (query: string) => void;
  onToggleCategory: (category: Category) => void;
  onPrice: (price: PriceBand) => void;
  onDateRange: (from: number, to: number) => void;
  onQuickRange: (days: number) => void; // 0 = today
  onClear: () => void;
}

const PRICE_LABELS: ReadonlyArray<{ band: PriceBand; label: string }> = [
  { band: "any", label: "Any" },
  { band: "free", label: "Free" },
  { band: "mid", label: "£ · ££" },
  { band: "high", label: "£££" },
];

const QUICK_RANGES: ReadonlyArray<{ days: number; label: string }> = [
  { days: 0, label: "Today" },
  { days: 7, label: "Next 7 days" },
  { days: 14, label: "Next 2 weeks" },
];

/** December dates in the demo window; "YYYY-12-DD" feeds the native date inputs. */
const isoDate = (day: number): string => `2026-12-${String(day).padStart(2, "0")}`;
const parseDay = (value: string): number | null => {
  const day = Number(value.split("-")[2]);
  return Number.isInteger(day) && day >= 1 && day <= 31 ? day : null;
};

export function FilterSidebar(props: FilterSidebarProps) {
  const { filters, resultCount, dateLabel } = props;

  return (
    <aside>
      <div className="brand">
        <div className="logo">🌈</div>
        <div>
          OutSavvy Explorer<small>discover queer events nearby</small>
        </div>
      </div>

      <div className="search">
        <input
          placeholder="Search events, venues, DJs…"
          aria-label="Search"
          value={filters.query}
          onChange={(e) => props.onSearch(e.target.value)}
        />
      </div>

      <div className="section">
        <h3>Dates</h3>
        <div className="chips quick">
          {QUICK_RANGES.map(({ days, label }) => (
            <span
              key={label}
              className={`chip${isActive(filters, days) ? " on" : ""}`}
              onClick={() => props.onQuickRange(days)}
            >
              {label}
            </span>
          ))}
        </div>
        <div className="date-row">
          <input
            type="date"
            value={isoDate(filters.from)}
            aria-label="From date"
            onChange={(e) => {
              const day = parseDay(e.target.value);
              if (day) props.onDateRange(Math.min(day, filters.to), Math.max(day, filters.to));
            }}
          />
          <span className="dash">–</span>
          <input
            type="date"
            value={isoDate(filters.to)}
            aria-label="To date"
            onChange={(e) => {
              const day = parseDay(e.target.value);
              if (day) props.onDateRange(Math.min(filters.from, day), Math.max(filters.from, day));
            }}
          />
        </div>
      </div>

      <div className="section">
        <h3>Category</h3>
        <div className="chips">
          {CATEGORIES.map((category) => (
            <span
              key={category}
              className={`chip${filters.categories.includes(category) ? " on" : ""}`}
              data-c={category}
              onClick={() => props.onToggleCategory(category)}
            >
              {category}
            </span>
          ))}
        </div>
      </div>

      <div className="section">
        <h3>Price</h3>
        <div className="price">
          {PRICE_LABELS.map(({ band, label }) => (
            <button key={band} className={filters.price === band ? "on" : ""} onClick={() => props.onPrice(band)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="spacer" />
      <div className="result-count">
        <b>{resultCount}</b> events · {dateLabel} · within filters
      </div>
      <button className="clear" onClick={props.onClear}>
        ✕ Clear all filters
      </button>
      <div className="foot">
        Events scraped from outsavvy.com at build time · cached in IndexedDB.
        <br />
        Venues geocoded via OpenStreetMap.
      </div>
    </aside>
  );
}

function isActive(filters: Filters, days: number): boolean {
  return days === 0
    ? filters.from === filters.to && filters.from === TODAY
    : filters.from === TODAY && filters.to === TODAY + days - 1;
}

/** Demo window: "today" is Dec 5. */
const TODAY = 5;
