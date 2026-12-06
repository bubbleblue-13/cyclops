import type { Model } from '../types';
import { parseGrib2Json, syntheticGrid, type Grid } from './grid';
import { useStore } from '../store';

/**
 * Grid provider. Tries the GFS proxy (/api/wind) once at start-up; if that works,
 * forecast hours are fetched lazily (snapped to 3 h) and refreshed every 6 h.
 * Otherwise (offline / not configured) every hour comes from the synthetic generator.
 */
const SIX_H = 6 * 3600 * 1000;
const synth = new Map<string, Grid>();
const live = new Map<number, { g: Grid; at: number }>();
const pending = new Set<number>();
let liveEnabled = false;
let model: Model = 'GFS';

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

async function fetchLive(snap: number): Promise<boolean> {
  if (pending.has(snap)) return false;
  pending.add(snap);
  try {
    const r = await fetch(`/api/wind?hour=${snap}`);
    if (!r.ok) throw new Error(String(r.status));
    const g = parseGrib2Json(await r.json(), snap, model);
    if (!g) throw new Error('bad grid');
    live.set(snap, { g, at: Date.now() });
    return true;
  } catch {
    return false;
  } finally {
    pending.delete(snap);
  }
}

export async function initWind(): Promise<void> {
  const ok = await fetchLive(0);
  liveEnabled = ok;
  useStore.setState({ windLive: ok });
  if (ok) setInterval(() => live.clear(), SIX_H); // GFS cycles every 6 h
}

export function setWindModel(m: Model): void {
  model = m;
}

/** Synchronous: returns the best grid available right now for an integer hour. */
export function peekGrid(hour: number, m: Model): Grid {
  model = m;
  if (liveEnabled) {
    const snap = Math.max(0, Math.round(hour / 3) * 3);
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
