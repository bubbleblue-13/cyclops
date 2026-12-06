import type { Basin, Fix, Storm } from '../types';
import { bearing, distanceNm, wrapLon } from './geo';
import { categoryOf } from './colors';

export const BASIN_NAME: Record<Basin, string> = {
  AL: 'Atlantic',
  EP: 'E. Pacific',
  WP: 'W. Pacific',
  IO: 'Indian',
  SH: 'S. Hemisphere',
};

export function nowFix(s: Storm): Fix {
  return s.past[s.past.length - 1];
}

/** Hours (relative to storm.issued) for a timeline hour (relative to t0). */
export function stormHour(s: Storm, hour: number, t0: number): number {
  return hour + (t0 - s.issued) / 3_600_000;
}

/** Interpolated fix at storm-relative hour `h` (clamped to the available data). */
export function fixAt(s: Storm, h: number): Fix {
  const all = s.forecast.length ? [...s.past, ...s.forecast] : s.past;
  if (h <= all[0].h) return all[0];
  if (h >= all[all.length - 1].h) return all[all.length - 1];
  let i = 1;
  while (all[i].h < h) i++;
  const a = all[i - 1];
  const b = all[i];
  const f = (h - a.h) / (b.h - a.h);
  return {
    h,
    lat: a.lat + (b.lat - a.lat) * f,
    lon: a.lon + wrapLon(b.lon - a.lon) * f,
    wind: a.wind + (b.wind - a.wind) * f,
    pressure: a.pressure + (b.pressure - a.pressure) * f,
    pEst: a.pEst || b.pEst,
  };
}

export function movement(s: Storm): { dir: number; speedKt: number } {
  if (s.motion) return s.motion;
  const p = s.past;
  if (p.length < 2) return { dir: 0, speedKt: 0 };
  const a = p[p.length - 2];
  const b = p[p.length - 1];
  const dt = Math.max(1, b.h - a.h);
  return {
    dir: bearing(a.lat, a.lon, b.lat, b.lon),
    speedKt: distanceNm(a.lat, a.lon, b.lat, b.lon) / dt,
  };
}

export function typeLabel(basin: Basin, wind: number): string {
  if (wind < 34) return 'Tropical Depression';
  if (wind < 64) return 'Tropical Storm';
  if (basin === 'WP') return wind >= 130 ? 'Super Typhoon' : 'Typhoon';
  if (basin === 'AL' || basin === 'EP') return wind >= 96 ? 'Major Hurricane' : 'Hurricane';
  return 'Tropical Cyclone';
}

export function categoryBadge(wind: number): string {
  const c = categoryOf(wind);
  return c.label;
}

/** Gust estimate (kt) when the feed gives none: ~1.25× sustained. */
export function gustOf(wind: number): number {
  return Math.round(wind * 1.25);
}

/** Pressure label: "~928 hPa est." when the value is only an estimate. */
export function presLabel(f: Fix): string {
  return f.pEst ? `~${Math.round(f.pressure)} hPa est.` : `${Math.round(f.pressure)} hPa`;
}