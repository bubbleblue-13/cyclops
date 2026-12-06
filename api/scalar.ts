/**
 * Vercel Serverless Function — GFS temperature / pressure / wave-height proxy.
 *
 * Fronts the `scalar-fNNN.json` files that the GitHub Actions pipeline publishes next
 * to the wind files (branch `data`). Base URL: SCALAR_GRID_URL, e.g.
 *   https://raw.githubusercontent.com/<user>/<repo>/data/scalar
 * (the proxy appends `-f{hour:03}.json`). Without it, WIND_GRID_URL ending in `/wind`
 * is reused with `/scalar` swapped in. If neither is set this returns 404 and the
 * client keeps its synthetic fields.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';

function upstream(hour: number): string | null {
  const wind = process.env.WIND_GRID_URL;
  const base = process.env.SCALAR_GRID_URL ?? (wind ? wind.replace(/wind\/?$/, 'scalar') : null);
  if (!base) return null;
  return `${base.replace(/\/$/, '')}-f${String(hour).padStart(3, '0')}.json`;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const raw = Number(Array.isArray(req.query.hour) ? req.query.hour[0] : req.query.hour ?? 0);
  const hour = Math.max(0, Math.min(240, Math.round((Number.isFinite(raw) ? raw : 0) / 3) * 3));
  const url = upstream(hour);
  if (!url) {
    res.status(404).json({ error: 'SCALAR_GRID_URL is not configured' });
    return;
  }
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(9000) });
    if (!r.ok) throw new Error(`upstream ${r.status}`);
    const json = await r.json();
    res.setHeader('Cache-Control', 's-maxage=21600, stale-while-revalidate=3600');
    res.status(200).json(json);
  } catch (e) {
    res.status(502).json({ error: String((e as Error).message) });
  }
}