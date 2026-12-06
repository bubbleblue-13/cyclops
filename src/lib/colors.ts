import { scaleLinear } from 'd3-scale';
import { interpolateRgb } from 'd3-interpolate';
import type { LayerId } from '../types';

/* ───────── Storm intensity palette ───────── */
export interface Category {
  key: 'TD' | 'TS' | 'C1' | 'C2' | 'C3' | 'C4' | 'C5';
  label: string;
  short: string;
  color: string;
  /** minimum sustained wind (kt) */
  min: number;
}
export const CATEGORIES: Category[] = [
  { key: 'TD', label: 'Tropical Depression', short: 'TD',    color: '#1F7FD1', min: 0 },
  { key: 'TS', label: 'Tropical Storm',      short: 'TS',    color: '#0E8F72', min: 34 },
  { key: 'C1', label: 'Category 1',          short: 'Cat 1', color: '#A67C00', min: 64 },
  { key: 'C2', label: 'Category 2',          short: 'Cat 2', color: '#E07A00', min: 83 },
  { key: 'C3', label: 'Category 3',          short: 'Cat 3', color: '#D9480F', min: 96 },
  { key: 'C4', label: 'Category 4',          short: 'Cat 4', color: '#C92A2A', min: 113 },
  { key: 'C5', label: 'Category 5',          short: 'Cat 5', color: '#A61E6D', min: 137 },
];
export function categoryOf(windKt: number): Category {
  let c = CATEGORIES[0];
  for (const k of CATEGORIES) if (windKt >= k.min) c = k;
  return c;
}

/* ───────── Scalar colour ramps (d3-scale) ───────── */
export const WIND_STOPS = ['#3B5BDB', '#2FBF71', '#F4D03F', '#E8590C', '#C2255C', '#7048E8'];
/** wind speed in knots → colour */
export const windScale = scaleLinear<string>()
  .domain([0, 10, 20, 34, 50, 64])
  .range(WIND_STOPS)
  .interpolate(interpolateRgb)
  .clamp(true);

export const tempScale = scaleLinear<string>()
  .domain([-40, -20, 0, 12, 24, 34, 45])
  .range(['#3B2A8F', '#3B5BDB', '#4FB0C6', '#79C46A', '#F4D03F', '#E8590C', '#B3261E'])
  .interpolate(interpolateRgb)
  .clamp(true);

export const presScale = scaleLinear<string>()
  .domain([940, 980, 1000, 1013, 1026, 1040])
  .range(['#7048E8', '#3B5BDB', '#4FB0C6', '#8896A4', '#D9A441', '#E8590C'])
  .interpolate(interpolateRgb)
  .clamp(true);

export const waveScale = scaleLinear<string>()
  .domain([0, 1, 2.5, 5, 8, 12])
  .range(['#0F2A3F', '#1F5F7A', '#2FBF9F', '#F4D03F', '#E8590C', '#C2255C'])
  .interpolate(interpolateRgb)
  .clamp(true);

export const radarScale = scaleLinear<string>()
  .domain([10, 25, 35, 45, 55, 65])
  .range(['#3B8EEA', '#2FBF71', '#F4D03F', '#E8590C', '#C2255C', '#7048E8'])
  .interpolate(interpolateRgb)
  .clamp(true);

/** Pre-computed LUT: speed (kt, 0‥maxKt) → [r,g,b] */
export function buildLUT(scale: (v: number) => string, lo: number, hi: number, n = 256) {
  const out = new Uint8ClampedArray(n * 3);
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  for (let i = 0; i < n; i++) {
    c.fillStyle = scale(lo + ((hi - lo) * i) / (n - 1));
    c.fillRect(0, 0, 1, 1);
    const d = c.getImageData(0, 0, 1, 1).data;
    out[i * 3] = d[0];
    out[i * 3 + 1] = d[1];
    out[i * 3 + 2] = d[2];
  }
  return out;
}

/* ───────── Legend definitions ───────── */
export interface LegendDef {
  title: string;
  /** native domain used for ticks / gradient */
  lo: number;
  hi: number;
  ticks: number[];
  scale: (v: number) => string;
  /** which unit family: 'wind' converts with the global unit toggle */
  kind: 'wind' | 'temp' | 'pres' | 'wave' | 'radar';
  unit?: string;
}
export const LEGENDS: Partial<Record<LayerId, LegendDef>> = {
  wind: { title: 'Wind speed', lo: 0, hi: 70, ticks: [0, 10, 20, 34, 50, 64], scale: windScale, kind: 'wind' },
  hurricanes: { title: 'Wind speed', lo: 0, hi: 70, ticks: [0, 10, 20, 34, 50, 64], scale: windScale, kind: 'wind' },
  temperature: { title: 'Air temperature', lo: -40, hi: 45, ticks: [-40, -20, 0, 20, 45], scale: tempScale, kind: 'temp', unit: '°C' },
  pressure: { title: 'Sea-level pressure', lo: 940, hi: 1040, ticks: [940, 980, 1000, 1013, 1040], scale: presScale, kind: 'pres', unit: 'hPa' },
  waves: { title: 'Significant wave height', lo: 0, hi: 12, ticks: [0, 1, 2.5, 5, 8, 12], scale: waveScale, kind: 'wave', unit: 'm' },
  radar: { title: 'Radar reflectivity', lo: 10, hi: 65, ticks: [10, 25, 35, 45, 55, 65], scale: radarScale, kind: 'radar', unit: 'dBZ' },
};
