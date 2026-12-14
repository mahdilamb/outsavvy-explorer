import * as cheerio from "cheerio";
import https from "node:https";
import zlib from "node:zlib";
import type { Category, EventItem } from "./types";
import { toIso, type IsoDate } from "./dates";

const LISTINGS_URL = "https://www.outsavvy.com/events";
const USER_AGENT =
  "OutSavvyExplorer/0.1 (personal demo; contact via github) +https://github.com/mahdilamb/outsavvy-explorer";

/**
 * Fetch via node:https — deliberately NOT the global fetch, which Next.js
 * patches at build time and which fails on this large response
 * ("Invariant: No cached response" + status-invariant errors).
 */
function httpsGet(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const request = https.get(
      url,
      { headers: { "User-Agent": USER_AGENT, "Accept-Encoding": "gzip, deflate" } },
      (response) => {
        if (response.statusCode && response.statusCode >= 300 && response.statusCode < 400) {
          const location = response.headers.location;
          response.destroy();
          if (location) {
            resolve(httpsGet(new URL(location, url).toString()));
            return;
          }
        }
        if ((response.statusCode ?? 500) >= 400) {
          response.destroy();
          reject(new Error(`OutSavvy responded ${response.statusCode} for ${url}`));
          return;
        }
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => chunks.push(chunk));
        response.on("end", () => {
          const body = Buffer.concat(chunks);
          const encoding = response.headers["content-encoding"];
          try {
            if (encoding === "gzip") resolve(zlib.gunzipSync(body).toString("utf8"));
            else if (encoding === "deflate") resolve(zlib.inflateSync(body).toString("utf8"));
            else resolve(body.toString("utf8"));
          } catch (error) {
            reject(error instanceof Error ? error : new Error(String(error)));
          }
        });
      },
    );
    request.on("error", reject);
  });
}

/** Card selectors — the listing markup is stable server-rendered HTML. */
const CARD = "div.event-feed";
const TITLE = ".entry-details h5";
const DATE = ".entry-details .time .copy";
const ADDRESS = ".entry-details .address .copy";
const PRICE = ".event-image .feature-price";
const IMAGE = ".event-image img[data-src], .event-image img[src]";

export interface ScrapeResult {
  events: EventItem[];
  /** Number of cards that could not be parsed, for visibility in logs. */
  skipped: number;
}

/**
 * Exact venue coordinates live on each event page
 * ("latitude": "51.58", "longitude": "-0.06"). No geocoder needed.
 */
export async function fetchEventPageCoords(url: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const html = await httpsGet(url);
    const latMatch = html.match(/["']?latitude["']?\s*[:=]\s*["']?(-?\d{1,3}\.\d+)/i);
    const lngMatch = html.match(/["']?longitude["']?\s*[:=]\s*["']?(-?\d{1,3}\.\d+)/i);
    if (!latMatch || !lngMatch) return null;
    const lat = Number(latMatch[1]);
    const lng = Number(lngMatch[1]);
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    return { lat, lng };
  } catch (error) {
    console.warn(`[coords] page fetch failed for ${url}: ${describeError(error)}`);
    return null;
  }
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message.slice(0, 120) : String(error);
}

/**
 * Scrape the public OutSavvy listings page. Runs at build time only —
 * the deployed site is fully static and never touches outsavvy.com.
 */
export async function scrapeOutsavvyEvents(): Promise<ScrapeResult> {
  const html = await httpsGet(LISTINGS_URL);
  return parseListingHtml(html);
}

export function parseListingHtml(html: string): ScrapeResult {
  const $ = cheerio.load(html);
  const events: EventItem[] = [];
  let skipped = 0;

  $(CARD).each((_, cardEl) => {
    const card = $(cardEl);
    const link = card.closest("a[href*='/event/']").attr("href") ?? card.parent("a[href*='/event/']").attr("href");
    const title = $(TITLE, card).text().trim();
    const dateLabel = $(DATE, card).text().trim();
    const venue = $(ADDRESS, card).text().replace(/\s+/g, " ").trim();
    const priceLabel = $(PRICE, card).text().trim() || "See tickets";
    const imageUrl = $(IMAGE, card).attr("data-src") ?? $(IMAGE, card).attr("src") ?? null;

    if (!link || !title || !dateLabel) {
      skipped += 1;
      return;
    }

    const date = parseDate(dateLabel);
    if (!date) {
      skipped += 1;
      return;
    }

    events.push({
      id: parseId(link) ?? slugFrom(link),
      title: cleanTitle(title),
      url: absolute(link),
      category: guessCategory(title),
      dateLabel: stripOtherDates(dateLabel),
      date,
      venue: venue || "Venue TBC",
      city: parseCity(venue),
      lat: null, // geocoded separately (see lib/geocode.ts)
      lng: null,
      priceLabel,
      isFree: /\bFREE\b|^FREE/.test(priceLabel) || /PWYC/i.test(priceLabel),
      minPrice: 0,
      maxPrice: 0,
      imageUrl: imageUrl && !imageUrl.includes("preloader") ? imageUrl : null,
    });
  });

  return { events: events.map(withDerivedPrices), skipped };
}

const MONTHS: Readonly<Record<string, number>> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
};

/** "Sunday 6th December 2026 (+ 15 other dates)" → "2026-12-06" */
function parseDate(dateLabel: string): IsoDate | null {
  const match = dateLabel.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\s+(\d{4})\b/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = MONTHS[match[2].toLowerCase()];
  const year = Number(match[3]);
  if (!month || day < 1 || day > 31) return null;
  return toIso(new Date(year, month - 1, day));
}

function stripOtherDates(dateLabel: string): string {
  return dateLabel.replace(/\s*\(\+[^)]*\)\s*$/, "").trim();
}

function parseId(link: string): string | null {
  const match = link.match(/\/event\/(\d+)/);
  return match ? match[1] : null;
}

function slugFrom(link: string): string {
  const tail = link.split("/").pop() ?? link;
  return tail.replace(/[^a-z0-9-]/gi, "").slice(0, 48) || crypto.randomUUID();
}

function absolute(link: string): string {
  return link.startsWith("http") ? link : `https://www.outsavvy.com${link}`;
}

function cleanTitle(title: string): string {
  return title.replace(/\s+/g, " ").trim();
}

function parseCity(venue: string): string {
  const match = venue.match(/,\s*([A-Za-z ]+)$/);
  return match ? match[1].trim() : "London";
}

/**
 * Keyword-based categorisation — OutSavvy's categories endpoint is deprecated,
 * so titles are matched against the tags the site itself surfaces.
 */
function guessCategory(title: string): Category {
  const t = title.toLowerCase();
  if (/panto|cabaret|drag|queens?\b|lipsync/.test(t)) return "Drag";
  if (/club|rave|night\b|dance party|after ?party|decks|disco/.test(t)) return "Club Night";
  if (/pride|protest|march|trans\+/.test(t)) return "Pride";
  if (/workshop|class|yoga|pilates|life drawing|making|club\b/.test(t)) return "Workshop";
  if (/fundraiser|charity|mutual aid|solidarity/.test(t)) return "Charity";
  return "Social";
}

function withDerivedPrices(event: EventItem): EventItem {
  if (event.isFree) {
    return { ...event, minPrice: 0, maxPrice: 0 };
  }
  const amounts = [...event.priceLabel.matchAll(/£\s*(\d+(?:\.\d+)?)/g)].map((m) => parseFloat(m[1]));
  if (/PWYC/i.test(event.priceLabel) && amounts.length > 0) amounts.unshift(0);
  if (amounts.length === 0) return { ...event, minPrice: 0, maxPrice: 0 };
  return { ...event, minPrice: Math.min(...amounts), maxPrice: Math.max(...amounts) };
}
