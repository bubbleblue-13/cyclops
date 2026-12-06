import type { Units } from '../types';

export const UNIT_LABEL: Record<Units, string> = { kt: 'kt', kmh: 'km/h', mph: 'mph' };
const FACTOR: Record<Units, number> = { kt: 1, kmh: 1.852, mph: 1.15078 };

/** knots → chosen unit */
export function fromKt(kt: number, u: Units): number {
  return kt * FACTOR[u];
}
export function fmtWind(kt: number, u: Units, withUnit = true): string {
  const v = Math.round(fromKt(kt, u));
  return withUnit ? `${v} ${UNIT_LABEL[u]}` : String(v);
}
/** m/s → knots */
export const MS_TO_KT = 1.943844;

export function fmtLat(lat: number): string {
  return `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'}`;
}
export function fmtLon(lon: number): string {
  const l = ((((lon + 180) % 360) + 360) % 360) - 180;
  return `${Math.abs(l).toFixed(1)}°${l >= 0 ? 'E' : 'W'}`;
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const p2 = (n: number) => String(n).padStart(2, '0');
/** "07 DEC" (UTC) */
export function fmtDay(ms: number): string {
  const d = new Date(ms);
  return `${p2(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]}`;
}
/** "SUN 07 · 18:00Z" */
export function fmtStamp(ms: number): string {
  const d = new Date(ms);
  return `${DAYS[d.getUTCDay()]} ${p2(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]} · ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}Z`;
}
export function fmtAgo(ms: number): string {
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
}
