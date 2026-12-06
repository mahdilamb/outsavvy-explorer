# OutSavvy Explorer

A map-first explorer for OutSavvy events — diamond pins on a live London map,
rich hover cards, a draggable multi-week day pager, and sidebar filters
(category / dates / price / free-text search) persisted in the URL hash.
Statically exported and hosted on GitHub Pages.

## How data flows

```
npm run snapshot        ← the ONLY place that touches the network
  ├─ scrape outsavvy.com listings (542 events)
  ├─ geocode distinct venues (Photon → Nominatim fallback, 1 req/s)
  └─ write data/events-snapshot.json   (committed)
                          │
next build                ← reads the snapshot, zero network requests
                          └─ static export → out/ → GitHub Pages
```

### Dev mode

`npm run dev` → **http://localhost:3000/outsavvy-explorer/** (the Pages
`basePath` applies in dev too — `/` is expected to 404).

`next dev` works exactly like the build: it reads the committed snapshot feed
(`data/events-snapshot.json`), so hot reloads never hit OutSavvy or the
geocoders.

Geocoding requests are cached in **`data/geocache.json`, which is gitignored**
— it's a local dev cache. Run `npm run snapshot` to pull fresh listings and
grow your local cache (new venues only; already-geocoded venues are never
re-requested). Every `snapshot` run geocodes up to 150 new venues, so the
pin coverage grows run over run.

### Fallbacks

- No snapshot file → the bundled mock dataset renders (clearly labelled).
- `EVENTS_FRESH=1 npm run build` → live scrape during build (data only, no
  geocoding), for the occasional out-of-band refresh.

## Scripts

| command | what it does |
| --- | --- |
| `npm run dev` | dev server (snapshot feed, no network) |
| `npm run build` | static export to `out/` |
| `npm run snapshot` | pull + geocode → refresh the snapshot feed |
| `npm run lint` | eslint |

## Stack

Next.js 16 (App Router, static export) · TypeScript throughout (no `any`) ·
Tailwind v4 · Leaflet + CARTO Voyager tiles (key in the tile URL, from
`NEXT_PUBLIC_CARTO_KEY`) · cheerio for the scrape · IndexedDB cache on the
client for instant repeat visits and offline use.

Deployed by `.github/workflows/deploy.yml` on every push to `main`.
