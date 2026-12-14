import L, { type Map as LeafletMap, type Marker } from "leaflet";
import type { EventItem } from "./types";

/**
 * Imperative marker/tooltip engine for the event map.
 * Ported 1:1 from the validated design mockup:
 *   - one diamond pin per venue (count badge when several events share it)
 *   - rich hover card: image, category, date, venue, price, Book button
 *   - multi-event venues accordion through a ‹ 1/3 › stepper + date breakdown
 *   - click pin = sticky; Esc / bare-map click / second click closes
 *   - hover intent: leaving pin (or card) keeps the tooltip open while the
 *     cursor stays inside the corridor between them
 */

const PIN_HTML = '<div class="pinwrap"><div class="pin"></div></div>';
const PIN_HTML_CLUSTER = (count: number) =>
  `<div class="pinwrap"><div class="pin"><b class="c">${count}</b></div></div>`;

export interface PinsController {
  /** Rebuild all markers for the given (already filtered) events. */
  render: (events: EventItem[]) => void;
  /** "Locate me": drop the blue dot + accuracy halo and fly to it. */
  locate: () => void;
  destroy: () => void;
}

export function createPinsController(map: LeafletMap): PinsController {
  const layer = L.layerGroup().addTo(map);
  let pinned: Marker | null = null;
  let hoverTip: Marker | null = null;
  let graceOff: (() => void) | null = null;
  let meLayer: L.LayerGroup | null = null;

  function endGrace(): void {
    if (graceOff) {
      graceOff();
      graceOff = null;
    }
  }

  function closePinned(): void {
    if (!pinned) return;
    endGrace();
    pinned.closeTooltip();
    pinned = null;
  }

  function startGrace(marker: Marker): void {
    endGrace();
    const tip = marker.getTooltip()?.getElement();
    if (!tip) return;
    const tipRect = tip.getBoundingClientRect();
    const mapRect = map.getContainer().getBoundingClientRect();
    const point = map.latLngToContainerPoint(marker.getLatLng());
    const px = mapRect.left + point.x;
    const py = mapRect.top + point.y;
    const pad = 14;
    const zone = {
      l: Math.min(tipRect.left, px) - pad,
      r: Math.max(tipRect.right, px) + pad,
      t: Math.min(tipRect.top, py) - pad,
      b: Math.max(tipRect.bottom, py) + pad,
    };
    const check = (ev: MouseEvent): void => {
      if (pinned || hoverTip !== marker) {
        endGrace();
        return;
      }
      const outside =
        ev.clientX < zone.l || ev.clientX > zone.r || ev.clientY < zone.t || ev.clientY > zone.b;
      if (outside) {
        endGrace();
        marker.closeTooltip();
        hoverTip = null;
      }
    };
    graceOff = () => document.removeEventListener("mousemove", check);
    document.addEventListener("mousemove", check);
  }

  /** Open above the pin, or below when there isn't room. */
  function setTipDirection(marker: Marker): void {
    const y = map.latLngToContainerPoint(marker.getLatLng()).y;
    const el = marker.getTooltip()?.getElement();
    const height = (el && el.offsetHeight) || 430; // measured, or estimate pre-open
    const tooltip = marker.getTooltip();
    if (!tooltip) return;
    const direction = y < height + 30 ? "bottom" : "top";
    tooltip.options.direction = direction;
    tooltip.options.offset = direction === "top" ? [0, -16] : [0, 16];
  }

  /** Once real size is known, flip if the card overflows the map edge. */
  function fitTooltip(marker: Marker): void {
    const tooltip = marker.getTooltip();
    if (!tooltip || !tooltip.isOpen()) return;
    const el = tooltip.getElement();
    const mapRect = map.getContainer().getBoundingClientRect();
    const rect = el?.getBoundingClientRect();
    if (!el || !rect) return;
    if (tooltip.options.direction === "top" && rect.top < mapRect.top - 2) {
      tooltip.options.direction = "bottom";
      tooltip.options.offset = [0, 16];
      tooltip.update();
    } else if (tooltip.options.direction === "bottom" && rect.bottom > mapRect.bottom - 2) {
      tooltip.options.direction = "top";
      tooltip.options.offset = [0, -16];
      tooltip.update();
    }
  }

  function attachPinBehaviour(marker: Marker, group: EventItem[]): void {
    // Manual control: Leaflet's built-in mouseover/mouseout/click handlers must
    // all go — its click handler re-renders the tooltip from stored HTML and
    // wipes the wired stepper buttons.
    marker.off("mouseover");
    marker.off("mouseout");
    marker.off("click");

    marker.on("tooltipopen", () => {
      const el = marker.getTooltip()?.getElement();
      if (!el) return;
      for (const type of ["click", "dblclick", "mousedown", "contextmenu"] as const) {
        el.addEventListener(type, (ev) => {
          ev.stopPropagation(); // keep clicks away from the map (click-off close)
          if (type !== "click") ev.preventDefault(); // never kill <a> navigation
        });
      }
      if (group.length > 1) wireStepper(marker, group);
      el.onmouseleave = () => {
        if (!pinned) startGrace(marker);
      };
      requestAnimationFrame(() => fitTooltip(marker));
    });

    marker.on("mouseover", () => {
      endGrace();
      if (pinned && pinned !== marker) closePinned();
      if (!pinned) {
        if (hoverTip !== marker) {
          hoverTip?.closeTooltip();
          setTipDirection(marker);
          marker.openTooltip();
          hoverTip = marker;
        }
      }
    });

    marker.on("mouseout", (e) => {
      if (pinned) return;
      const tip = marker.getTooltip()?.getElement();
      const related = e.originalEvent.relatedTarget;
      if (tip && related instanceof Node && tip.contains(related)) return;
      if (graceOff && hoverTip === marker) return; // watcher already running
      startGrace(marker);
    });

    marker.on("click", (e) => {
      L.DomEvent.stop(e.originalEvent);
      if (pinned === marker) {
        closePinned();
        return;
      }
      closePinned();
      if (hoverTip === marker) hoverTip = null;
      endGrace();
      setTipDirection(marker);
      marker.openTooltip();
      pinned = marker;
    });
  }

  function cardHtml(event: EventItem): string {
    const freeClass = event.isFree ? "free" : "";
    return `
      <span class="cat">${escapeHtml(event.category)}</span>
      <h4>${escapeHtml(event.title)}</h4>
      <div class="meta">📅 ${escapeHtml(event.dateLabel)}<br>📍 ${escapeHtml(event.venue)}</div>
      <div class="price-line ${freeClass}">${escapeHtml(event.priceLabel)}</div>`;
  }

  /** The card image links straight to the event page on outsavvy.com. */
  function imageHtml(event: EventItem): string {
    if (!event.imageUrl) return "";
    return `
      <a class="img-link" href="${escapeHtml(event.url)}" target="_blank" rel="noreferrer" title="Open event page">
        <img src="${escapeHtml(event.imageUrl)}" alt="">
      </a>`;
  }

  function clusterContent(group: EventItem[], index: { current: number }): string {
    const current = group[index.current];
    const byDate = groupByDate(group);
    return `
      <div class="tip">
        ${imageHtml(current)}
        <div class="body">
          <div class="step">
            <button class="s-btn" data-s="-1" aria-label="Previous event">‹</button>
            <span class="s-count">${index.current + 1} / ${group.length}</span>
            <button class="s-btn" data-s="1" aria-label="Next event">›</button>
          </div>
          ${cardHtml(current)}
          <div class="also">
            <div class="also-h">Dates at this venue</div>
            ${[...byDate.entries()]
              .map(
                ([date, items]) => `
              <div class="also-date">${escapeHtml(date)}</div>
              ${items
                .map(
                  (item) => `
                <div class="also-row ${item.index === index.current ? "cur" : ""}" data-i="${item.index}">
                  <span class="d">${escapeHtml(timeOnly(item.event.dateLabel))}</span>
                  <span class="t2">${escapeHtml(item.event.title)}</span>
                  <span class="p">${escapeHtml(item.event.priceLabel)}</span>
                </div>`,
                )
                .join("")}
            </div>`,
              )
              .join("")}
          </div>
        </div>
      </div>`;
  }

  function wireStepper(marker: Marker, group: EventItem[]): void {
    const index = { current: 0 };
    const refresh = (): void => {
      marker.getTooltip()?.setContent(clusterContent(group, index));
      wire();
    };
    const wire = (): void => {
      const el = marker.getTooltip()?.getElement();
      if (!el) return;
      el.querySelectorAll<HTMLButtonElement>(".s-btn").forEach((button) => {
        button.onclick = (ev) => {
          ev.stopPropagation();
          ev.preventDefault();
          const step = Number(button.dataset.s);
          index.current = (index.current + step + group.length) % group.length;
          refresh();
        };
      });
      el.querySelectorAll<HTMLDivElement>(".also-row").forEach((row) => {
        row.onclick = (ev) => {
          ev.stopPropagation();
          ev.preventDefault();
          index.current = Number(row.dataset.i);
          refresh();
        };
      });
    };
    wire();
  }

  function makeSingleMarker(event: EventItem): Marker {
    const marker = L.marker([event.lat ?? 0, event.lng ?? 0], {
      icon: L.divIcon({ className: "", html: PIN_HTML, iconSize: [0, 0], iconAnchor: [0, 0] }),
    });
    marker.bindTooltip(
      `<div class="tip">${imageHtml(event)}<div class="body">${cardHtml(event)}</div></div>`,
      { className: "os-tip", direction: "top", offset: [0, -16], opacity: 1, interactive: true, closeOnClick: false },
    );
    attachPinBehaviour(marker, [event]);
    return marker;
  }

  function makeVenueMarker(group: EventItem[]): Marker {
    const index = { current: 0 };
    const marker = L.marker([group[0].lat ?? 0, group[0].lng ?? 0], {
      icon: L.divIcon({
        className: "",
        html: PIN_HTML_CLUSTER(group.length),
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      }),
    });
    marker.bindTooltip(clusterContent(group, index), {
      className: "os-tip",
      direction: "top",
      offset: [0, -16],
      opacity: 1,
      interactive: true,
      closeOnClick: false,
    });
    attachPinBehaviour(marker, group);
    return marker;
  }

  map.on("click", closePinned);
  const onEscape = (ev: KeyboardEvent): void => {
    if (ev.key === "Escape") closePinned();
  };
  document.addEventListener("keydown", onEscape);

  return {
    render(events: EventItem[]): void {
      pinned = null;
      hoverTip = null;
      endGrace();
      layer.clearLayers();

      const byVenue = groupByVenue(events);
      for (const group of byVenue.values()) {
        const located = group.filter((event) => event.lat !== null && event.lng !== null);
        if (located.length === 0) continue;
        const marker = located.length === 1 ? makeSingleMarker(located[0]) : makeVenueMarker(located);
        layer.addLayer(marker);
      }
    },
    locate(): void {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude, accuracy } = position.coords;
          if (meLayer) map.removeLayer(meLayer);
          meLayer = L.layerGroup([
            L.circle([latitude, longitude], {
              radius: accuracy || 60,
              color: "#4d9dff",
              weight: 1,
              fillColor: "#4d9dff",
              fillOpacity: 0.15,
            }),
            L.circleMarker([latitude, longitude], {
              radius: 7,
              color: "#fff",
              weight: 3,
              fillColor: "#4d9dff",
              fillOpacity: 1,
            }),
          ]).addTo(map);
          map.setView([latitude, longitude], 14);
        },
        () => showToast("Location unavailable — check browser permissions"),
        { enableHighAccuracy: true, timeout: 8000 },
      );
    },
    destroy(): void {
      endGrace();
      document.removeEventListener("keydown", onEscape);
      map.off("click", closePinned);
      layer.remove();
    },
  };
}

/* ---------- helpers ---------- */

function groupByVenue(events: EventItem[]): Map<string, EventItem[]> {
  const groups = new Map<string, EventItem[]>();
  for (const event of events) {
    const key = `${event.venue}|${event.lat}|${event.lng}`;
    const group = groups.get(key);
    if (group) group.push(event);
    else groups.set(key, [event]);
  }
  // Stable, date-ordered lineup within each venue.
  for (const group of groups.values()) {
    group.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  }
  return groups;
}

function groupByDate(group: EventItem[]): Map<string, Array<{ event: EventItem; index: number }>> {
  const byDate = new Map<string, Array<{ event: EventItem; index: number }>>();
  group.forEach((event, index) => {
    const date = event.dateLabel.split(" · ")[0] || event.dateLabel;
    const items = byDate.get(date);
    if (items) items.push({ event, index });
    else byDate.set(date, [{ event, index }]);
  });
  return byDate;
}

function timeOnly(dateLabel: string): string {
  return dateLabel.split(" · ")[1] ?? "";
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showToast(message: string): void {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}
