"use client";

import { useEffect, useRef } from "react";
import type { Map as LeafletMap } from "leaflet";
import type { EventItem } from "@/lib/types";
import { createPinsController, type PinsController } from "@/lib/map-pins";

/**
 * The Leaflet map pane. Loaded client-side only (Leaflet needs `window`),
 * with the imperative pin engine from lib/map-pins.ts driven by props.
 */
export default function EventMap({ events, locateSignal }: { events: EventItem[]; locateSignal: number }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const pinsRef = useRef<PinsController | null>(null);

  useEffect(() => {
    let disposed = false;

    async function init(): Promise<void> {
      const L = await import("leaflet");
      await import("leaflet/dist/leaflet.css");

      if (disposed || !containerRef.current) return;
      const map = L.map(containerRef.current, { zoomControl: false }).setView([51.525, -0.09], 12);
      // The key must be part of the URL itself — Leaflet does not forward
      // unknown options as query params, and CARTO serves degraded tiles
      // to keyless requests.
      const cartoKey = process.env.NEXT_PUBLIC_CARTO_KEY;
      const tileUrl =
        "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png" +
        (cartoKey ? `?key=${cartoKey}` : "");
      L.tileLayer(tileUrl, {
        attribution: "© OpenStreetMap © CARTO",
        subdomains: "abcd",
        maxZoom: 20,
      }).addTo(map);
      L.control.zoom({ position: "bottomright" }).addTo(map);

      mapRef.current = map;
      pinsRef.current = createPinsController(map);
      pinsRef.current.render(events);
    }

    void init();
    return () => {
      disposed = true;
      pinsRef.current?.destroy();
      pinsRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // init once; event updates flow through the effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    pinsRef.current?.render(events);
  }, [events]);

  useEffect(() => {
    if (locateSignal > 0) pinsRef.current?.locate();
  }, [locateSignal]);

  return <div id="map" ref={containerRef} aria-label="Event map" />;
}
