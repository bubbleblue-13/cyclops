/**
 * Live GFS temperature (°C), sea-level pressure (hPa) and GFS-Wave significant wave
 * height (m) from the GitHub Actions pipeline (scalar-fNNN.json via /api/scalar).
 * 1° global grid: 360 × 181, row 0 = 90°N, column 0 = 0°E, null = no data (land).
 * When the feed is unavailable, `scalarSampler` returns null and the caller keeps
 * using the synthetic field.
 */
export type ScalarKey = 'temp' | 'pres' | 'wave';

const NX = 360;
const NY = 181;
const MAX_FH = 120;
const SIX_H = 6 * 3600 * 1000;
const RETRY_MS = 60_000;

type Frame = Partial<Record<ScalarKey, Float32Array>>;
const frames = new Map<number, Frame>(); // keyed by GFS forecast hour
const pending = new Set<number>();
const failedAt = new Map<number, number>();
let enabled = false;
let started = false;
let offsetH = 0; // hours between the GFS cycle time and "now"
let onLoad: (() => void) | null = null;
const statusListeners = new Set<() => void>();

/** True once the live scalar feed has been reached (used by the legend label). */
export function isScalarLive(): boolean {
  return enabled;
}

/** Notifies when the live/synthetic status changes. Returns an unsubscribe function. */
export function subscribeScalarStatus(fn: () => void): () => void {
  statusListeners.add(fn);
  return () => {
    statusListeners.delete(fn);
  };
}

/** Called whenever a new frame arrives so the canvas can redraw at once. */
export function setScalarListener(fn: (() => void) | null): void {
  onLoad = fn;
}

function toFloat(a: unknown): Float32Array | undefined {
  if (!Array.isArray(a) || a.length !== NX * NY) return undefined;
  const out = new Float32Array(NX * NY);
  for (let i = 0; i < out.length; i++) {
    const v = a[i];
    out[i] = typeof v === 'number' ? v : NaN;
  }
  return out;
}

function parse(json: any): Frame {
  return { temp: toFloat(json?.temp), pres: toFloat(json?.pres), wave: toFloat(json?.wave) };
}

async function loadCycle(): Promise<void> {
  try {
    const r = await fetch('/api/scalar?hour=0');
    if (!r.ok) throw new Error(String(r.status));
    const json = await r.json();
    const ref = Date.parse(json?.header?.refTime ?? '');
    offsetH = Number.isFinite(ref) ? Math.max(0, Math.round((Date.now() - ref) / 3_600_000)) : 0;
    frames.clear();
    failedAt.clear();
    frames.set(0, parse(json));
    enabled = true;
    onLoad?.();
    statusListeners.forEach((f) => f());
  } catch {
    if (!enabled) setTimeout(() => void loadCycle(), RETRY_MS); // not configured yet / transient failure
  }
}

function initScalar(): void {
  if (started) return;
  started = true;
  void loadCycle();
  setInterval(() => void loadCycle(), SIX_H); // GFS cycles every 6 h
}

async function fetchFrame(fh: number): Promise<void> {
  if (frames.has(fh) || pending.has(fh)) return;
  if (Date.now() - (failedAt.get(fh) ?? 0) < RETRY_MS) return;
  pending.add(fh);
  try {
    const r = await fetch(`/api/scalar?hour=${fh}`);
    if (!r.ok) throw new Error(String(r.status));
    frames.set(fh, parse(await r.json()));
    onLoad?.();
  } catch {
    failedAt.set(fh, Date.now());
  } finally {
    pending.delete(fh);
  }
}

/** Nearest already-loaded frame (by forecast hour) that carries `key`. */
function nearest(key: ScalarKey, fh: number): Float32Array | null {
  let best: Float32Array | null = null;
  let bd = Infinity;
  for (const [k, f] of frames) {
    const arr = f[key];
    if (!arr) continue;
    const d = Math.abs(k - fh);
    if (d < bd) {
      bd = d;
      best = arr;
    }
  }
  return best;
}

/** Bilinear sample on the 1° grid; NaN neighbours (land) are skipped, all-NaN → NaN. */
function bil(arr: Float32Array, lon: number, lat: number): number {
  const x = ((lon % 360) + 360) % 360;
  let y = 90 - lat;
  y = y < 0 ? 0 : y > NY - 1.0001 ? NY - 1.0001 : y;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const x1 = x0 + 1 >= NX ? 0 : x0 + 1;
  const a = arr[y0 * NX + x0];
  const b = arr[y0 * NX + x1];
  const c = arr[(y0 + 1) * NX + x0];
  const d = arr[(y0 + 1) * NX + x1];
  const wa = (1 - fx) * (1 - fy);
  const wb = fx * (1 - fy);
  const wc = (1 - fx) * fy;
  const wd = fx * fy;
  let s = 0;
  let w = 0;
  if (a === a) { s += a * wa; w += wa; }
  if (b === b) { s += b * wb; w += wb; }
  if (c === c) { s += c * wc; w += wc; }
  if (d === d) { s += d * wd; w += wd; }
  return w > 1e-4 ? s / w : NaN;
}

/**
 * Sampler for `key` at timeline `hour` (0 = now), blended between the two surrounding
 * 3-hourly frames. Returns null when live data is not available yet (use the synthetic
 * field). The sampler returns NaN where there is no data (e.g. waves over land).
 */
export function scalarSampler(key: ScalarKey, hour: number): ((lon: number, lat: number) => number) | null {
  initScalar();
  if (!enabled) return null;
  const fx = Math.max(0, Math.min(MAX_FH, hour + offsetH));
  const f0 = Math.min(MAX_FH, Math.floor(fx / 3) * 3);
  const f1 = Math.min(MAX_FH, f0 + 3);
  const t = f1 === f0 ? 0 : (fx - f0) / 3;
  void fetchFrame(f0);
  if (f1 !== f0) void fetchFrame(f1);
  const A = frames.get(f0)?.[key] ?? nearest(key, f0);
  const B = frames.get(f1)?.[key] ?? nearest(key, f1);
  if (!A || !B) return null;
  if (A === B || t === 0) return (lon, lat) => bil(A, lon, lat);
  return (lon, lat) => {
    const va = bil(A, lon, lat);
    const vb = bil(B, lon, lat);
    if (va !== va) return vb;
    if (vb !== vb) return va;
    return va + (vb - va) * t;
  };
}