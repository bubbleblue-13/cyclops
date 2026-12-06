import type { Map as MLMap } from 'maplibre-gl';
import { easeInOutCubic, prefersReducedMotion } from './motion';
import { invMercY, mercX, mercY, wrapLon } from './geo';

let map: MLMap | null = null;
export const setMap = (m: MLMap | null) => {
  map = m;
};
export const getMap = () => map;

/** 1.5 s fly (instant jump under reduced motion). */
export function flyToPlace(lon: number, lat: number, zoom?: number): void {
  if (!map) return;
  const z = zoom ?? Math.max(map.getZoom(), 4.6);
  if (prefersReducedMotion()) map.jumpTo({ center: [lon, lat], zoom: z });
  else map.flyTo({ center: [lon, lat], zoom: z, duration: 1500, easing: easeInOutCubic, essential: false });
}

/** 400 ms ease for small camera moves. */
export function easeToPlace(lon: number, lat: number): void {
  if (!map) return;
  if (prefersReducedMotion()) map.jumpTo({ center: [lon, lat] });
  else map.easeTo({ center: [lon, lat], duration: 400, easing: easeInOutCubic });
}

/** Screen ⇄ Web-Mercator view used by the canvas renderers (no pitch / bearing). */
export interface View {
  w: number;
  h: number;
  ws: number; // world size in px
  cx: number; // centre mercator x (0‥1)
  cy: number;
}
export function readView(m: MLMap, w: number, h: number): View {
  const c = m.getCenter();
  return { w, h, ws: 512 * Math.pow(2, m.getZoom()), cx: mercX(c.lng), cy: mercY(c.lat) };
}
export const projX = (v: View, lon: number): number => {
  let d = mercX(lon) - v.cx;
  d -= Math.round(d); // nearest world copy
  return d * v.ws + v.w / 2;
};
export const projY = (v: View, lat: number): number => (mercY(lat) - v.cy) * v.ws + v.h / 2;
export const unprojLon = (v: View, x: number): number => wrapLon(((v.cx + (x - v.w / 2) / v.ws) * 360) - 180);
export const unprojLat = (v: View, y: number): number => invMercY(Math.max(0.001, Math.min(0.999, v.cy + (y - v.h / 2) / v.ws)));
