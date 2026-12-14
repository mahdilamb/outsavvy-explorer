"use client";

import { todayIso, type IsoDate } from "@/lib/dates";
import { CATEGORIES, type Category, type Filters, type PriceBand } from "@/lib/types";

interface FilterSidebarProps {
  filters: Filters;
  resultCount: number;
  dateLabel: string;
  onSearch: (query: string) => void;
  onToggleCategory: (category: Category) => void;
  onPrice: (price: PriceBand) => void;
  onDateRange: (from: IsoDate, to: IsoDate) => void;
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

/** Native date inputs already emit ISO dates. */
function parseIsoInput(value: string): IsoDate | null {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

export function FilterSidebar(props: FilterSidebarProps) {
  const { filters, resultCount, dateLabel } = props;
  const today = todayIso();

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
              className={`chip${isActive(filters, days, today) ? " on" : ""}`}
              onClick={() => props.onQuickRange(days)}
            >
              {label}
            </span>
          ))}
        </div>
        <div className="date-row">
          <input
            type="date"
            value={filters.from}
            aria-label="From date"
            onChange={(e) => {
              const from = parseIsoInput(e.target.value);
              if (from) props.onDateRange(from < filters.to ? from : filters.to, filters.to);
            }}
          />
          <span className="dash">–</span>
          <input
            type="date"
            value={filters.to}
            aria-label="To date"
            onChange={(e) => {
              const to = parseIsoInput(e.target.value);
              if (to) props.onDateRange(filters.from, to > filters.from ? to : filters.from);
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
        Events fetched at build time from outsavvy.com · cached in IndexedDB.
        <br />
        Coordinates from the event pages themselves.
      </div>
    </aside>
  );
}

function isActive(filters: Filters, days: number, today: IsoDate): boolean {
  const to = days === 0 ? today : addDaysLocal(today, days - 1);
  return filters.from === (days === 0 ? today : today) && filters.to === to;
}

function addDaysLocal(iso: IsoDate, days: number): IsoDate {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
