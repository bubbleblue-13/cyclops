import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, Map as MLMap, Marker } from 'maplibre-gl';
import type { Feature, FeatureCollection, LineString, Point, Polygon } from 'geojson';
import type { Fix, Storm } from '../types';
import { useStore } from '../store';
import { categoryOf } from './colors';
import { conePolygon } from './geo';
import { fixAt, nowFix, stormHour } from './storms';
import { createMarkerEl, updateMarkerEl } from './markerEl';
import { easeToPlace, flyToPlace } from './mapInstance';
import { easeInOutQuad, prefersReducedMotion } from './motion';
import { fmtStamp, fmtWind, UNIT_LABEL } from './units';

type LineFC = FeatureCollection<LineString>;
const empty = <G extends LineString | Point | Polygon>(): FeatureCollection<G> => ({ type: 'FeatureCollection', features: [] });

const REVEAL_MS = 1200;

/** Interpolated cut of a polyline sequence [a→b→c…] to the first `count` segments (fractional). */
function reveal(
  segs: { a: Fix; b: Fix }[],
  from: number,
  visible: number,
): { a: [number, number]; b: [number, number]; i: number }[] {
  const out: { a: [number, number]; b: [number, number]; i: number }[] = [];
  segs.forEach((s, k) => {
    const idx = from + k;
    if (idx >= visible) return;
    const f = Math.min(1, visible - idx);
    const a: [number, number] = [s.a.lon, s.a.lat];
    const b: [number, number] =
      f >= 1 ? [s.b.lon, s.b.lat] : [s.a.lon + (s.b.lon - s.a.lon) * f, s.a.lat + (s.b.lat - s.a.lat) * f];
    out.push({ a, b, i: k });
  });
  return out;
}

export class StormLayers {
  private markers = new Map<string, { marker: Marker; el: HTMLElement }>();
  private popup: maplibregl.Popup;
  private rev = { id: null as string | null, start: 0, p: 1 };
  private raf = 0;
  private prev = { storms: null as Storm[] | null, sel: null as string | null, layer: '', hour: NaN, units: '', t0: 0, follow: false };
  private unsub: () => void;

  constructor(private map: MLMap) {
    for (const id of ['tracks-past', 'tracks-fcst', 'cones', 'fixes']) {
      map.addSource(id, { type: 'geojson', data: empty() });
    }
        map.addLayer({ id: 'cone-fill', type: 'fill', source: 'cones', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['*', 0.2, ['get', 'op']] } });
    map.addLayer({
      id: 'cone-line',
      type: 'line',
      source: 'cones',
      layout: { 'line-join': 'round' },
      paint: { 'line-color': ['get', 'color'], 'line-width': 1.6, 'line-opacity': ['*', 0.85, ['get', 'op']] },
    });
    map.addLayer({
      id: 'track-past',
      type: 'line',
      source: 'tracks-past',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': ['get', 'color'], 'line-width': 3, 'line-opacity': ['get', 'op'] },
    });
    map.addLayer({
      id: 'track-fcst',
      type: 'line',
      source: 'tracks-fcst',
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: { 'line-color': ['get', 'color'], 'line-width': 3, 'line-opacity': ['get', 'op'], 'line-dasharray': [1.8, 1.6] },
    });
    map.addLayer({
      id: 'fixes',
      type: 'circle',
      source: 'fixes',
      paint: {
        'circle-radius': ['case', ['==', ['get', 'kind'], 'fcst'], 4.2, 3.2],
        'circle-color': ['get', 'color'],
        'circle-opacity': ['get', 'op'],
        'circle-stroke-color': ['case', ['==', ['get', 'kind'], 'fcst'], '#F2F5F8', '#0B1620'],
        'circle-stroke-width': 1.2,
        'circle-stroke-opacity': ['get', 'op'],
      },
    });

    this.popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: 'eyewall-popup', offset: 10 });
    const show = (e: maplibregl.MapLayerMouseEvent) => {
      const f = e.features?.[0];
      if (!f) return;
      map.getCanvas().style.cursor = 'pointer';
      const p = f.properties as { ts: number; wind: number; pres: number; pest: boolean; kind: string };
      const u = useStore.getState().units;
      const coords = (f.geometry as Point).coordinates as [number, number];
      this.popup
        .setLngLat(coords)
        .setHTML(
          `<div class="pp-t">${fmtStamp(p.ts)}</div>
           <div class="pp-r"><span>${p.kind === 'fcst' ? 'Forecast wind' : 'Wind'}</span><b>${fmtWind(p.wind, u)}</b></div>
           <div class="pp-r"><span>Pressure</span><b>${p.pest ? `~${Math.round(p.pres)} hPa est.` : `${Math.round(p.pres)} hPa`}</b></div>`,
        )
        .addTo(map);
    };
    map.on('mousemove', 'fixes', show);
    map.on('click', 'fixes', show);
    map.on('mouseleave', 'fixes', () => {
      map.getCanvas().style.cursor = '';
      this.popup.remove();
    });

    this.unsub = useStore.subscribe(() => this.sync());
    this.sync();
  }

  destroy(): void {
    this.unsub();
    cancelAnimationFrame(this.raf);
    this.popup.remove();
    this.markers.forEach((m) => m.marker.remove());
    this.markers.clear();
  }

  private sync(): void {
    const s = useStore.getState();
    const p = this.prev;
    const stormsChanged = s.storms !== p.storms;
    const selChanged = s.selectedId !== p.sel;
    const dataChanged = stormsChanged || selChanged || s.layer !== p.layer;
    const hourChanged = s.hour !== p.hour || s.t0 !== p.t0;

    if (stormsChanged) this.reconcile(s.storms);
    if (stormsChanged || selChanged || hourChanged) this.placeMarkers(s.storms, s.selectedId, s.hour, s.t0);

    if (selChanged && s.selectedId) {
      const st = s.storms.find((x) => x.id === s.selectedId);
      if (st) {
        const fx = fixAt(st, stormHour(st, s.hour, s.t0));
        flyToPlace(fx.lon, fx.lat, Math.max(this.map.getZoom(), 4.8));
        this.startReveal(st.id);
      }
    }
    if (!selChanged && hourChanged && s.following && s.selectedId) {
      const st = s.storms.find((x) => x.id === s.selectedId);
      if (st) {
        const fx = fixAt(st, stormHour(st, s.hour, s.t0));
        easeToPlace(fx.lon, fx.lat);
      }
    }
    if (dataChanged || s.units !== p.units) this.setData();

    this.prev = { storms: s.storms, sel: s.selectedId, layer: s.layer, hour: s.hour, units: s.units, t0: s.t0, follow: s.following };
  }

  private reconcile(storms: Storm[]): void {
    const ids = new Set(storms.map((x) => x.id));
    for (const [id, m] of this.markers) {
      if (!ids.has(id)) {
        m.marker.remove();
        this.markers.delete(id);
      }
    }
    for (const st of storms) {
      if (this.markers.has(st.id)) continue;
      const el = createMarkerEl(st, (id) => useStore.getState().select(id));
      const marker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([nowFix(st).lon, nowFix(st).lat]).addTo(this.map);
      this.markers.set(st.id, { marker, el });
    }
  }

  private placeMarkers(storms: Storm[], sel: string | null, hour: number, t0: number): void {
    for (const st of storms) {
      const m = this.markers.get(st.id);
      if (!m) continue;
      const fx = fixAt(st, stormHour(st, hour, t0));
      m.marker.setLngLat([fx.lon, fx.lat]);
      updateMarkerEl(m.el, st, fx, st.id === sel);
    }
  }

  private startReveal(id: string): void {
    cancelAnimationFrame(this.raf);
    if (prefersReducedMotion()) {
      this.rev = { id, start: 0, p: 1 };
      this.setData();
      return;
    }
    this.rev = { id, start: performance.now(), p: 0 };
    const tick = (now: number) => {
      const t = Math.min(1, (now - this.rev.start) / REVEAL_MS);
      this.rev.p = easeInOutQuad(t);
      this.setData();
      if (t < 1) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  private setData(): void {
    const { storms, selectedId, layer } = useStore.getState();
    const showAll = layer === 'hurricanes';
    const past: LineFC = empty();
    const fcst: LineFC = empty();
    const cones: FeatureCollection<Polygon> = empty();
    const fixes: FeatureCollection<Point> = empty();

    for (const st of storms) {
      const isSel = st.id === selectedId;
      if (!isSel && !showAll) continue;
      const op = isSel ? 1 : 0.45;
      const p = isSel && this.rev.id === st.id ? this.rev.p : 1;
      const now = nowFix(st);

      const pastSegs = st.past.slice(1).map((b, i) => ({ a: st.past[i], b }));
      const chain = [now, ...st.forecast];
      const fcstSegs = chain.slice(1).map((b, i) => ({ a: chain[i], b }));
      const total = pastSegs.length + fcstSegs.length;
      const visible = p * total;

      for (const r of reveal(pastSegs, 0, visible)) {
        const seg = pastSegs[r.i];
        past.features.push({
          type: 'Feature',
          properties: { color: categoryOf((seg.a.wind + seg.b.wind) / 2, st.basin).color, op, sid: st.id },
          geometry: { type: 'LineString', coordinates: [r.a, r.b] },
        });
      }
      for (const r of reveal(fcstSegs, pastSegs.length, visible)) {
        const seg = fcstSegs[r.i];
        fcst.features.push({
          type: 'Feature',
          properties: { color: categoryOf((seg.a.wind + seg.b.wind) / 2, st.basin).color, op, sid: st.id },
          geometry: { type: 'LineString', coordinates: [r.a, r.b] },
        });
      }

      if (st.forecast.length) {
        const ring = conePolygon([now, ...st.forecast].map((f) => ({ lat: f.lat, lon: f.lon, lead: f.h - now.h })));
        const coneOp = Math.max(0, (p - 0.55) / 0.45) * (isSel ? 1 : 0.5);
        if (ring && coneOp > 0)
          cones.features.push({
            type: 'Feature',
            properties: { op: coneOp, color: categoryOf(now.wind, st.basin).color },
            geometry: { type: 'Polygon', coordinates: [ring] },
          });
      }

      // 6-hour fixes (observed) + forecast fixes
      const addFix = (f: Fix, kind: 'past' | 'fcst', idx: number) => {
        const shown = kind === 'past' ? idx <= visible : pastSegs.length + idx + 1 <= visible + 1e-6;
        if (!shown) return;
        fixes.features.push({
          type: 'Feature',
          properties: { color: categoryOf(f.wind, st.basin).color, op, kind, wind: f.wind, pres: f.pressure, pest: !!f.pEst, ts: st.issued + f.h * 3_600_000, sid: st.id },
          geometry: { type: 'Point', coordinates: [f.lon, f.lat] },
        });
      };
      st.past.forEach((f, i) => (f.h % 6 === 0 || i === st.past.length - 1) && addFix(f, 'past', i));
      st.forecast.forEach((f, i) => addFix(f, 'fcst', i));
    }

    (this.map.getSource('tracks-past') as GeoJSONSource).setData(past);
    (this.map.getSource('tracks-fcst') as GeoJSONSource).setData(fcst);
    (this.map.getSource('cones') as GeoJSONSource).setData(cones);
    (this.map.getSource('fixes') as GeoJSONSource).setData(fixes);
  }
}

export { UNIT_LABEL };
