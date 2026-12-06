import type { DataStatus, Storm } from '../types';
import { demoStorms } from '../data/mock';
import { idbGet, idbSet } from './idb';

export const STORM_REFRESH_MS = 10 * 60 * 1000; // NHC / JTWC: every 10 minutes
const CACHE_MAX_AGE = 24 * 3600 * 1000;

export interface StormResult {
  storms: Storm[];
  status: DataStatus;
  updatedAt: number;
}

/**
 * Live feed (via /api/storms) → IndexedDB cache → built-in demo storms.
 * `forceDemo` skips the network entirely.
 */
export async function loadStorms(forceDemo: boolean): Promise<StormResult> {
  if (forceDemo) return { storms: demoStorms(), status: 'demo', updatedAt: Date.now() };
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 9000);
    const res = await fetch('/api/storms', { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(String(res.status));
    const json = (await res.json()) as { storms?: Storm[]; updated?: number };
    if (!Array.isArray(json.storms)) throw new Error('bad payload');
    const updatedAt = json.updated ?? Date.now();
    void idbSet('storms', { storms: json.storms, at: updatedAt });
    return { storms: json.storms, status: 'live', updatedAt };
  } catch {
    const cached = await idbGet<{ storms: Storm[]; at: number }>('storms');
    if (cached && Date.now() - cached.at < CACHE_MAX_AGE && cached.storms.length) {
      return { storms: cached.storms, status: 'cache', updatedAt: cached.at };
    }
    return { storms: demoStorms(), status: 'demo', updatedAt: Date.now() };
  }
}
