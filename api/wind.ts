/**
 * Vercel Serverless Function — GFS wind grid proxy (GRIB → JSON).
 *
 * Decoding GRIB2 inside a serverless function is heavy, so this proxy fronts a
 * pre-processed feed. Point WIND_GRID_URL at any endpoint that returns the
 * standard `grib2json` shape for 10 m wind (UGRD + VGRD):
 *
 *   [ { header: { nx, ny, lo1, la1, dx, dy, ... }, data: [...] },   // U
 *     { header: { ... },                           data: [...] } ]  // V
 *
 * The URL receives `?hour=<0..120>` (forecast hour, snapped to 3 h). A simple
 * pipeline: a cron job runs NOAA's `grib_filter` for each GFS cycle, pipes the
 * result through `grib2json`, and writes `wind-fNNN.json` to object storage.
 * Set WIND_GRID_URL=https://your-bucket.example.com/wind  (the proxy appends
 * `-f{hour:03}.json`) — or adapt `upstream()` below.
 *
 * Without WIND_GRID_URL this returns 404 and the client falls back to its
 * built-in synthetic wind field.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';

function upstream(hour: number): string | null {
  const base = process.env.WIND_GRID_URL;
  if (!base) return null;
  return `${base.replace(/\/$/, '')}-f${String(hour).padStart(3, '0')}.json`;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const raw = Number(Array.isArray(req.query.hour) ? req.query.hour[0] : req.query.hour ?? 0);
  const hour = Math.max(0, Math.min(240, Math.round((Number.isFinite(raw) ? raw : 0) / 3) * 3));
  const url = upstream(hour);
  if (!url) {
    res.status(404).json({ error: 'WIND_GRID_URL is not configured' });
    return;
  }
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`upstream ${r.status}`);
    const json = await r.json();
    // GFS cycles every 6 h
    res.setHeader('Cache-Control', 's-maxage=21600, stale-while-revalidate=3600');
    res.status(200).json(json);
  } catch (e) {
    res.status(502).json({ error: String((e as Error).message) });
  }
}
