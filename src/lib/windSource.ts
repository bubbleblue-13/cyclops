import type { Model } from '../types';
import { parseGrib2Json, syntheticGrid, type Grid } from './grid';
import { useStore } from '../store';

/**
 * Grid provider. Tries the GFS proxy (/api/wind) once at start-up; if that works,
 * forecast hours are fetched lazily (snapped to 3 h) and refreshed every 6 h.
 * Otherwise (offline / not configured) every hour comes from the synthetic generator.
 *
 * Time alignment: the timeline treats hour 0 as "now", but GFS f000 is valid at
 * the cycle time (4-10 h before now). At start-up we read `refTime` from the f000
 * header and compute `offsetH`; timeline hour h then maps to GFS hour h + offsetH.
 */
const SIX_H = 6 * 3600 * 1000;
const MAX_FH = 120; // the GitHub Actions pipeline produces f000 … f120
const synth = new Map<string, Grid>();
const live = new Map<number, { g: Grid; at: number }>(); // keyed by GFS forecast hour
const pending = new Set<number>();
let liveEnabled = false;
let model: Model = 'GFS';
let offsetH = 0; // hours between GFS cycle time and "now"
let onLoad: (() => void) | null = null;

/** Called whenever a new live grid arrives, so the renderer can refresh at once. */
export function setWindListener(fn: () => void): void {
  onLoad = fn;
}

function synthetic(hour: number, m: Model): Grid {
  const key = `${m}:${hour}`;
  let g = synth.get(key);
  if (!g) {
    g = syntheticGrid(hour, m);
    synth.set(key, g);
    if (synth.size > 40) synth.delete(synth.keys().next().value as string); // small LRU
  }
  return g;
}

/** timeline hour → GFS forecast hour (snapped to 3 h, clamped to what we have) */
function toForecastHour(hour: number): number {
  return Math.max(0, Math.min(MAX_FH, Math.round((hour + offsetH) / 3) * 3));
}

async function fetchLive(snap: number): Promise<boolean> {
  if (pending.has(snap)) return false;
  pending.add(snap);
  try {
    const r = await fetch(`/api/wind?hour=${snap}`);
    if (!r.ok) throw new Error(String(r.status));
    // second argument only seeds the synthetic temperature/pressure background
    const g = parseGrib2Json(await r.json(), Math.max(0, snap - offsetH), model);
    if (!g) throw new Error('bad grid');
    live.set(snap, { g, at: Date.now() });
    onLoad?.();
    return true;
  } catch {
    return false;
  } finally {
    pending.delete(snap);
  }
}

/** Load f000, derive the cycle offset from its refTime, and reset the cache. */
async function loadCycle(): Promise<boolean> {
  try {
    const r = await fetch('/api/wind?hour=0');
    if (!r.ok) throw new Error(String(r.status));
    const json = await r.json();
    const ref = Date.parse((json as any)?.[0]?.header?.refTime ?? '');
    const off = Number.isFinite(ref) ? Math.max(0, Math.round((Date.now() - ref) / 3600000)) : 0;
    offsetH = off;
    const g = parseGrib2Json(json, 0, model);
    if (!g) throw new Error('bad grid');
    live.clear();
    live.set(0, { g, at: Date.now() });
    onLoad?.();
    return true;
  } catch {
    return false;
  }
}

export async function initWind(): Promise<void> {
  const ok = await loadCycle();
  liveEnabled = ok;
  useStore.setState({ windLive: ok });
  if (ok) onLoad?.(); // live mode is on now: re-sample the field
  if (ok) setInterval(() => void loadCycle(), SIX_H); // GFS cycles every 6 h
}

export function setWindModel(m: Model): void {
  model = m;
}

/** Synchronous: returns the best grid available right now for an integer hour. */
export function peekGrid(hour: number, m: Model): Grid {
  model = m;
  if (liveEnabled) {
    const snap = toForecastHour(hour);
    const hit = live.get(snap);
    if (hit) return hit.g;
    void fetchLive(snap);
    // nearest cached live grid while the request is in flight
    let best: Grid | null = null;
    let bd = Infinity;
    for (const [k, v] of live) {
      const d = Math.abs(k - snap);
      if (d < bd) {
        bd = d;
        best = v.g;
      }
    }
    if (best) return best;
  }
  return synthetic(hour, m);
}

export function windSourceLabel(): string {
  return liveEnabled ? 'GFS 10 m wind' : 'Synthetic wind field (demo)';
}