/**
 * Runtime-supported Leaflet options that @types/leaflet doesn't ship:
 *  - CARTO's `key` query param for basemap tiles
 *  - Tooltip `closeOnClick` (moved from Popups to Tooltips in Leaflet 1.9)
 */
import "leaflet";

declare module "leaflet" {
  interface TileLayerOptions {
    key?: string;
  }
  interface TooltipOptions {
    closeOnClick?: boolean;
  }
}
