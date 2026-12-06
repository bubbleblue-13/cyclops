export type Basin = 'AL' | 'EP' | 'WP' | 'IO' | 'SH';
export type BasinFilter = 'ALL' | Basin;
export type Units = 'kt' | 'kmh' | 'mph';
export type Model = 'GFS' | 'ECMWF';
export type LayerId =
  | 'wind'
  | 'radar'
  | 'satellite'
  | 'temperature'
  | 'pressure'
  | 'waves'
  | 'hurricanes';

/** One storm fix. `h` is hours relative to the storm's `issued` time (negative = past). */
export interface Fix {
  h: number;
  lat: number;
  lon: number;
  /** max sustained wind, knots */
  wind: number;
  /** min central pressure, hPa */
  pressure: number;
  /** true = pressure is an estimate (feed gave none); show "—" in the UI */
  pEst?: boolean;
}

export interface Storm {
  id: string;
  name: string;
  basin: Basin;
  /** Absolute ms epoch of h = 0 */
  issued: number;
  /** Observed fixes, oldest → current (last is "now") */
  past: Fix[];
  /** Forecast fixes after "now" (may be empty if the feed has no forecast) */
  forecast: Fix[];
  /** Optional reported motion (feeds); otherwise derived from the last two fixes */
  motion?: { dir: number; speedKt: number };
  source: 'demo' | 'live';
}

export type DataStatus = 'loading' | 'live' | 'cache' | 'demo';
export type SheetSnap = 'peek' | 'half' | 'full';

export const HOUR_MIN = -24;
export const HOUR_MAX = 120;
