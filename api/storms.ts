/**
 * Vercel Serverless Function — active tropical cyclones.
 *
 * Source: NOAA National Hurricane Center `CurrentStorms.json` (Atlantic, East &
 * Central Pacific). NHC publishes one current fix per storm here; it does not
 * include the forecast track, so `forecast` is empty and the UI says so.
 * (Forecast tracks live in NHC's GIS products — see README for how to add them.)
 *
 * JTWC (West Pacific / Indian / Southern Hemisphere) has no stable public JSON
 * feed; add a parser for its ATCF/WARNING products and append to `storms`.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';

interface NhcStorm {
  id: string;
  name: string;
  classification?: string;
  intensity?: string;
  pressure?: string;
  latitudeNumeric?: number | string;
  longitudeNumeric?: number | string;
  latitude?: string;
  longitude?: string;
  movementDir?: number | string;
  movementSpeed?: number | string;
  lastUpdate?: string;
}

function parseCoord(num: unknown, text: unknown): number | null {
  if (num !== undefined && num !== null && num !== '' && !Number.isNaN(Number(num))) return Number(num);
  if (typeof text === 'string') {
    const m = text.trim().match(/^([\d.]+)\s*°?\s*([NSEW])$/i);
    if (m) {
      const v = parseFloat(m[1]);
      return /[SW]/i.test(m[2]) ? -v : v;
    }
  }
  return null;
}

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  try {
    const r = await fetch('https://www.nhc.noaa.gov/CurrentStorms.json', {
      headers: { 'User-Agent': 'eyewall/1.0 (+https://vercel.com)' },
    });
    if (!r.ok) throw new Error(`NHC ${r.status}`);
    const json = (await r.json()) as { activeStorms?: NhcStorm[] };
    const storms = (json.activeStorms ?? [])
      .map((s) => {
        const lat = parseCoord(s.latitudeNumeric, s.latitude);
        const lon = parseCoord(s.longitudeNumeric, s.longitude);
        if (lat === null || lon === null) return null;
        const prefix = s.id.slice(0, 2).toLowerCase();
        const basin = prefix === 'al' ? 'AL' : 'EP'; // ep + cp → E. Pacific
        const issued = s.lastUpdate ? Date.parse(s.lastUpdate) : Date.now();
        const mph = Number(s.movementSpeed);
        return {
          id: s.id.toUpperCase(),
          name: s.name,
          basin,
          issued: Number.isFinite(issued) ? issued : Date.now(),
          past: [
            {
              h: 0,
              lat,
              lon,
              wind: Number(s.intensity) || 0,
              pressure: Number(s.pressure) || 1010,
            },
          ],
          forecast: [],
          motion:
            Number.isFinite(mph) && s.movementDir !== undefined
              ? { dir: Number(s.movementDir), speedKt: mph * 0.868976 }
              : undefined,
          source: 'live',
        };
      })
      .filter(Boolean);
    res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=300');
    res.status(200).json({ storms, updated: Date.now() });
  } catch (e) {
    res.status(502).json({ error: String((e as Error).message) });
  }
}
