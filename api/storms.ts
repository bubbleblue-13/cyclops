/**
 * Vercel Serverless Function — active tropical cyclones.
 *
 * Sources
 *  - NOAA NHC `CurrentStorms.json`: Atlantic, East & Central Pacific. One current
 *    fix per storm, no forecast track.
 *  - GDACS (JTWC advisories): West Pacific, Indian Ocean, Southern Hemisphere.
 *    Observed track + forecast track from the GDACS timeline export.
 *
 * Known limits of the GDACS data: no central pressure (shown as 1010 hPa, not real),
 * no forecast cone, and basin is derived from coordinates.
 *
 * Testing outside cyclone season: `/api/storms?recent=1` (or env GDACS_RECENT=1)
 * returns the most recent GDACS storm even if it has already ended, re-anchored to "now".
 * Disabled on production deployments.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';

type Basin = 'AL' | 'EP' | 'WP' | 'IO' | 'SH';
interface Fix {
  h: number;
  lat: number;
  lon: number;
  wind: number; // kt
    pressure: number; // hPa
  pEst?: boolean;
}
interface OutStorm {
  id: string;
  name: string;
  basin: Basin;
  issued: number;
  past: Fix[];
  forecast: Fix[];
  motion?: { dir: number; speedKt: number };
  source: 'live';
}

const UA = { 'User-Agent': 'cyclops/1.0 (+https://vercel.com)' };
const GDACS = 'https://www.gdacs.org/gdacsapi/api';
const MS_TO_KT = 1 / 0.514444;
const HOUR = 3_600_000;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** Estimated min pressure (hPa) from max wind (kt), Atkinson–Holliday. Only used when the feed has none; flagged with pEst. */
const estPressure = (kt: number) => Math.max(870, Math.round(1010 - Math.pow(Math.max(kt, 1) / 6.7, 1 / 0.644)));

async function getJson(url: string, tries = 2): Promise<any> {
  let err: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return await r.json();
    } catch (e) {
      err = e;
    }
  }
  throw err;
}

/* ───────────────────────── NHC (Atlantic / East + Central Pacific) ───────────────────────── */

interface NhcStorm {
  id: string;
  name: string;
  intensity?: string;
  pressure?: string;
  latitudeNumeric?: number | string;
  longitudeNumeric?: number | string;
  latitude?: string;
  longitude?: string;
  movementDir?: number | string;
  movementSpeed?: number | string;
    lastUpdate?: string;
  forecastAdvisory?: { url?: string };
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

/** Parse forecast positions from the NHC forecast advisory text. Returns [] on any mismatch. */
async function nhcForecast(url: string, issued: number): Promise<Fix[]> {
  try {
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(6000) });
    if (!r.ok) return [];
    const txt = (await r.text()).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ');
    const out: Fix[] = [];
    for (const b of txt.split(/(?:FORECAST|OUTLOOK) VALID/i).slice(1)) {
      const blk = b.slice(0, 300);
      const m = blk.match(/^\s*(\d{2})\/(\d{2})(\d{2})Z\s+([\d.]+)\s*([NS])\s+([\d.]+)\s*([EW])/);
      const w = blk.match(/MAX WIND\s+(\d+)\s*KT/i);
      if (!m || !w) continue;
      const d = new Date(issued);
      let t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), +m[1], +m[2], +m[3]);
      if (t < issued - 36 * HOUR) t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, +m[1], +m[2], +m[3]);
      const h = (t - issued) / HOUR;
      if (h <= 0 || h > 132) continue;
      const wind = +w[1];
      out.push({
        h,
        lat: (m[5] === 'S' ? -1 : 1) * parseFloat(m[4]),
        lon: (m[7] === 'W' ? -1 : 1) * parseFloat(m[6]),
        wind,
        pressure: estPressure(wind),
        pEst: true,
      });
    }
    return out.sort((a, b) => a.h - b.h);
  } catch {
    return [];
  }
}

async function fromNhc(): Promise<OutStorm[]> {
  const json = (await getJson('https://www.nhc.noaa.gov/CurrentStorms.json')) as { activeStorms?: NhcStorm[] };
  const out: OutStorm[] = [];
  for (const s of json.activeStorms ?? []) {
    const lat = parseCoord(s.latitudeNumeric, s.latitude);
    const lon = parseCoord(s.longitudeNumeric, s.longitude);
    if (lat === null || lon === null) continue;
    const prefix = s.id.slice(0, 2).toLowerCase();
    const basin: Basin = prefix === 'al' ? 'AL' : 'EP'; // ep + cp → E. Pacific
    const parsed = s.lastUpdate ? Date.parse(s.lastUpdate) : Date.now();
    const issued = Number.isFinite(parsed) ? parsed : Date.now();
    const mph = Number(s.movementSpeed);
    const wind = Number(s.intensity) || 0;
    const pres = Number(s.pressure);
    const pOk = Number.isFinite(pres) && pres > 800 && pres < 1100;
    const forecast = s.forecastAdvisory?.url ? await nhcForecast(s.forecastAdvisory.url, issued) : [];
    out.push({
      id: s.id.toUpperCase(),
      name: s.name,
      basin,
      issued,
      past: [{ h: 0, lat, lon, wind, pressure: pOk ? pres : estPressure(wind), ...(pOk ? {} : { pEst: true }) }],
      forecast,
      motion:
        Number.isFinite(mph) && s.movementDir !== undefined
          ? { dir: Number(s.movementDir), speedKt: mph * 0.868976 }
          : undefined,
      source: 'live',
    });
  }
  return out;
}

/* ───────────────────────── GDACS (West Pacific / Indian / Southern Hemisphere) ───────────────────────── */

/** "01 Nov 2026 00:00" → epoch ms (UTC). GDACS mixes short and full month names. */
function parseGdacsTime(s: unknown): number | null {
  const m = String(s ?? '').trim().match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\s+(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const mon = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase());
  if (mon < 0) return null;
  return Date.UTC(+m[3], mon, +m[1], +m[4], +m[5]);
}

/** GDACS has no basin field; Atlantic and the Pacific east of the dateline belong to NHC. */
function basinOf(lat: number, lon: number): Basin | null {
  const x = lon > 180 ? lon - 360 : lon;
  if (lat < 0) return 'SH';
  if (x >= 30 && x < 100) return 'IO';
  if (x >= 100 && x <= 180) return 'WP';
  return null;
}

/** Find the first string value stored under `key` anywhere in a JSON tree. */
function findUrl(o: any, key: string): string | null {
  if (!o || typeof o !== 'object') return null;
  if (typeof o[key] === 'string' && o[key].startsWith('http')) return o[key];
  for (const v of Object.values(o)) {
    const r = findUrl(v, key);
    if (r) return r;
  }
  return null;
}

const niceName = (n: string) =>
  n
    .replace(/-\d{2}$/, '')
    .toLowerCase()
    .replace(/(^|[\s-])\w/g, (c) => c.toUpperCase());

interface Row {
  t: number;
  lat: number;
  lon: number;
  wind: number; // kt
  pres: number;
  adv: number;
  actual: boolean;
  name: string;
}

function buildStorm(eventId: number, timeline: any, anchorNow: boolean): OutStorm | null {
  const raw = timeline?.channel?.item;
  const items: any[] = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const rows: Row[] = [];
  for (const it of items) {
    const t = parseGdacsTime(it.advisory_datetime);
    const lat = parseFloat(it.latitude);
    const lon = parseFloat(it.longitude);
    const ms = parseFloat(it.wind_speed); // m/s (35 kt = 18.0 m/s in sample data)
    if (t === null || !Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(ms)) continue;
    rows.push({
      t,
      lat,
      lon: lon > 180 ? lon - 360 : lon,
      wind: ms * MS_TO_KT,
      pres: parseFloat(it.pressure),
      adv: Number(it.advisory_number) || 0,
      actual: String(it.actual).toLowerCase() === 'true',
      name: String(it.name ?? ''),
    });
  }

  // observed track: one fix per timestamp (latest advisory wins), oldest → newest
  const obs = new Map<number, Row>();
  for (const r of rows) {
    if (!r.actual) continue;
    const p = obs.get(r.t);
    if (!p || r.adv >= p.adv) obs.set(r.t, r);
  }
  const past = [...obs.values()].sort((a, b) => a.t - b.t);
  if (!past.length) return null;
  const last = past[past.length - 1];

  // forecast: only the latest advisory's points that lie after the last observed fix
  const latestAdv = Math.max(...rows.map((r) => r.adv));
  const fc = new Map<number, Row>();
  for (const r of rows) if (!r.actual && r.adv === latestAdv && r.t > last.t) fc.set(r.t, r);
  const forecast = [...fc.values()].sort((a, b) => a.t - b.t);

  const basin = basinOf(last.lat, last.lon);
  if (!basin) return null;

    const toFix = (r: Row): Fix => {
    const ok = r.pres > 800 && r.pres < 1100; // GDACS reports 0 = unknown
    const wind = Math.round(r.wind * 10) / 10;
    return {
      h: (r.t - last.t) / HOUR,
      lat: r.lat,
      lon: r.lon,
      wind,
      pressure: ok ? r.pres : estPressure(wind),
      ...(ok ? {} : { pEst: true }),
    };
  };

  return {
    id: `GD${eventId}`,
    name: niceName(last.name || String(eventId)),
    basin,
    issued: anchorNow ? Math.floor(Date.now() / HOUR) * HOUR : last.t,
    past: past.filter((r) => last.t - r.t <= 72 * HOUR).map(toFix),
    forecast: forecast.filter((r) => r.t - last.t <= 132 * HOUR).map(toFix),
    source: 'live',
  };
}

async function fromGdacs(recent: number): Promise<OutStorm[]> {
  const windowDays = recent > 0 ? 60 : 30;
  const from = new Date(Date.now() - windowDays * 86_400_000).toISOString().slice(0, 10);
  const lists = await Promise.allSettled(
    ['Green', 'Orange', 'Red'].map((a) =>
      getJson(`${GDACS}/events/geteventlist/SEARCH?eventlist=TC&alertlevel=${a}&fromDate=${from}&pageSize=100`),
    ),
  );
  const events = new Map<number, any>();
  let okLists = 0;
  for (const l of lists) {
    if (l.status !== 'fulfilled') continue;
    okLists++;
    for (const f of l.value?.features ?? []) {
      const p = f?.properties;
      if (p?.eventtype === 'TC' && p.eventid) events.set(Number(p.eventid), p);
    }
  }
  if (!okLists) throw new Error('GDACS event list unavailable');

  let chosen = [...events.values()];
  chosen =
    recent > 0
      ? chosen.sort((a, b) => String(b.datemodified).localeCompare(String(a.datemodified))).slice(0, recent)
      : chosen.filter(
          (p) =>
            String(p.iscurrent).toLowerCase() === 'true' ||
            // fallback: event whose end date has not passed (GDACS dates are UTC without a zone)
            Date.parse(`${String(p.todate ?? '')}Z`) > Date.now() - 12 * HOUR,
        );

  const built = await Promise.allSettled(
    chosen.map(async (p) => {
      const detail = await getJson(p.url?.details ?? `${GDACS}/events/geteventdata?eventtype=TC&eventid=${p.eventid}`);
      const tl = findUrl(detail, 'timeline');
      if (!tl) throw new Error(`no timeline for ${p.eventid}`);
      return buildStorm(Number(p.eventid), await getJson(tl), recent > 0);
    }),
  );
  return built.flatMap((b) => (b.status === 'fulfilled' && b.value ? [b.value] : []));
}

/* ───────────────────────── handler ───────────────────────── */

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const allowRecent = process.env.VERCEL_ENV !== 'production';
  const q = allowRecent ? (Array.isArray(req.query.recent) ? req.query.recent[0] : req.query.recent) : undefined;
  const recent = Math.min(5, Math.max(0, Number(q) || Number(process.env.GDACS_RECENT) || 0));

  const [nhc, gd] = await Promise.allSettled([fromNhc(), fromGdacs(recent)]);
  if (nhc.status === 'rejected' && gd.status === 'rejected') {
    res.status(502).json({ error: `NHC: ${String(nhc.reason?.message ?? nhc.reason)}; GDACS: ${String(gd.reason?.message ?? gd.reason)}` });
    return;
  }
  const storms = [...(nhc.status === 'fulfilled' ? nhc.value : []), ...(gd.status === 'fulfilled' ? gd.value : [])];
    const degraded = nhc.status === 'rejected' || gd.status === 'rejected';
  res.setHeader('Cache-Control', recent > 0 || degraded ? 'no-store' : 's-maxage=600, stale-while-revalidate=300');
  res.status(200).json({
    storms,
    updated: Date.now(),
    feeds: { nhc: nhc.status, gdacs: gd.status },
    errors: {
      nhc: nhc.status === 'rejected' ? String(nhc.reason?.message ?? nhc.reason) : undefined,
      gdacs: gd.status === 'rejected' ? String(gd.reason?.message ?? gd.reason) : undefined,
    },
  });
}
