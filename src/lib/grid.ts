import type { Model } from '../types';
import { D2R } from './geo';

/** 2° global grid. lon 0‥358 (wraps), lat -88‥88. */
export const NX = 180;
export const NY = 89;
export const LAT0 = -88;
export const DLON = 2;
export const DLAT = 2;

export interface Grid {
  u: Float32Array; // m/s, eastward
  v: Float32Array; // m/s, northward
  temp: Float32Array; // °C
  pres: Float32Array; // hPa
}

export function emptyGrid(): Grid {
  const n = NX * NY;
  return { u: new Float32Array(n), v: new Float32Array(n), temp: new Float32Array(n), pres: new Float32Array(n) };
}

const gauss = (x: number, mu: number, sd: number) => Math.exp(-(((x - mu) / sd) ** 2));

/**
 * Procedural, physically-flavoured background atmosphere (trade easterlies,
 * mid-latitude westerlies, travelling planetary waves). Used as the demo wind
 * field and as the temperature / pressure background. `hour` evolves the
 * wave phase so the timeline visibly moves the pattern.
 */
export function syntheticGrid(hour: number, model: Model): Grid {
  const g = emptyGrid();
  const phase = hour * 0.021 + (model === 'ECMWF' ? 0.35 : 0);
  for (let j = 0; j < NY; j++) {
    const lat = LAT0 + j * DLAT;
    const p = lat * D2R;
    const al = Math.abs(lat);
    const cp = Math.cos(p);
    const u0 = -7.5 * gauss(al, 16, 11) + 13 * gauss(al, 46, 13) - 5 * gauss(al, 78, 9);
    const t0 = 28.5 - 0.0072 * lat * lat - 5 * Math.sin(p);
    const p0 = 1013 + 8 * gauss(al, 30, 10) - 14 * gauss(al, 62, 9) - 3 * gauss(al, 0, 8);
    for (let i = 0; i < NX; i++) {
      const l = i * DLON * D2R;
      const k = j * NX + i;
      g.u[k] = u0 + 4.2 * Math.sin(2 * l + 1.6 * p + phase) * cp + 2.2 * Math.sin(5 * l - 3 * p - phase * 1.7);
      g.v[k] =
        6.5 * Math.sin(3 * l + 1.3 * p - phase) * Math.pow(cp, 1.2) +
        3 * Math.cos(6 * l + 2 * p + phase * 1.4) * cp;
      g.temp[k] = t0 + 2.5 * Math.sin(2 * l + phase * 0.5) * cp + 1.2 * Math.sin(7 * l - 2 * p);
      g.pres[k] = p0 + 3 * Math.sin(3 * l + 2 * p - phase) * cp;
    }
  }
  return g;
}

/** Bilinear sample of a grid field with longitude wrap. */
export function sample(arr: Float32Array, lon: number, lat: number): number {
  const x = ((((lon % 360) + 360) % 360) / DLON);
  let y = (lat - LAT0) / DLAT;
  if (y < 0) y = 0;
  else if (y > NY - 1.0001) y = NY - 1.0001;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const x1 = x0 + 1 >= NX ? 0 : x0 + 1;
  const a = arr[y0 * NX + x0];
  const b = arr[y0 * NX + x1];
  const c = arr[(y0 + 1) * NX + x0];
  const d = arr[(y0 + 1) * NX + x1];
  return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy;
}

export function blendGrids(out: Grid, a: Grid, b: Grid, f: number): void {
  const n = NX * NY;
  const g = 1 - f;
  for (let i = 0; i < n; i++) {
    out.u[i] = a.u[i] * g + b.u[i] * f;
    out.v[i] = a.v[i] * g + b.v[i] * f;
    out.temp[i] = a.temp[i] * g + b.temp[i] * f;
    out.pres[i] = a.pres[i] * g + b.pres[i] * f;
  }
}

interface G2J {
  header: { nx: number; ny: number; lo1: number; la1: number; dx: number; dy: number };
  data: number[];
}

/**
 * Parse `grib2json` output (U then V component of 10 m wind) onto our grid.
 * Temperature/pressure stay synthetic (the proxy only carries wind).
 */
export function parseGrib2Json(json: unknown, hour: number, model: Model): Grid | null {
  if (!Array.isArray(json) || json.length < 2) return null;
  const U = json[0] as G2J;
  const V = json[1] as G2J;
  if (!U?.header || !V?.header || !U.data?.length || U.data.length !== V.data?.length) return null;
  const { nx, ny, lo1, la1, dx, dy } = U.header;
  if (!nx || !ny || U.data.length !== nx * ny) return null;
  const g = syntheticGrid(hour, model);
  const at = (arr: number[], lon: number, lat: number) => {
    // grib2json rows run north → south from la1, columns west → east from lo1
    let x = (((lon - lo1) % 360) + 360) % 360 / dx;
    let y = (la1 - lat) / dy;
    y = Math.max(0, Math.min(ny - 1.0001, y));
    x = Math.max(0, x);
    const x0 = Math.floor(x) % nx;
    const x1 = (x0 + 1) % nx;
    const y0 = Math.floor(y);
    const fx = x - Math.floor(x);
    const fy = y - y0;
    const a = arr[y0 * nx + x0];
    const b = arr[y0 * nx + x1];
    const c = arr[(y0 + 1) * nx + x0];
    const d = arr[(y0 + 1) * nx + x1];
    return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy;
  };
  for (let j = 0; j < NY; j++) {
    const lat = LAT0 + j * DLAT;
    for (let i = 0; i < NX; i++) {
      const lon = i * DLON;
      g.u[j * NX + i] = at(U.data, lon, lat);
      g.v[j * NX + i] = at(V.data, lon, lat);
    }
  }
  return g;
}
