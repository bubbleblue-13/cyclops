export const D2R = Math.PI / 180;
const NM_PER_RAD = 3440.065;

export function mercX(lon: number): number {
  return (lon + 180) / 360;
}
export function mercY(lat: number): number {
  const l = Math.max(-85.0511, Math.min(85.0511, lat)) * D2R;
  return 0.5 - Math.log(Math.tan(Math.PI / 4 + l / 2)) / (2 * Math.PI);
}
export function invMercY(y: number): number {
  return (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
}
/** wrap a longitude difference into (-180, 180] */
export function wrapLon(d: number): number {
  return ((((d + 180) % 360) + 360) % 360) - 180;
}

export function destination(
  lat: number,
  lon: number,
  brgDeg: number,
  distNm: number,
): [number, number] {
  const d = distNm / NM_PER_RAD;
  const b = brgDeg * D2R;
  const p1 = lat * D2R;
  const l1 = lon * D2R;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 =
    l1 +
    Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  let lo = l2 / D2R;
  // keep longitude continuous with the input point
  lo = lon + wrapLon(lo - lon);
  return [lo, p2 / D2R];
}

export function bearing(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const p1 = lat1 * D2R;
  const p2 = lat2 * D2R;
  const dl = wrapLon(lon2 - lon1) * D2R;
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return ((Math.atan2(y, x) / D2R) + 360) % 360;
}

export function distanceNm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const p1 = lat1 * D2R;
  const p2 = lat2 * D2R;
  const dp = p2 - p1;
  const dl = wrapLon(lon2 - lon1) * D2R;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * NM_PER_RAD * Math.asin(Math.min(1, Math.sqrt(a)));
}

const CONE_TABLE: [number, number][] = [
  [0, 10],
  [12, 26],
  [24, 39],
  [36, 53],
  [48, 63],
  [60, 76],
  [72, 89],
  [96, 114],
  [120, 151],
];
/** Nominal cone-of-uncertainty radius in nautical miles at lead time h (hours). */
export function coneRadiusNm(h: number): number {
  if (h <= 0) return CONE_TABLE[0][1];
  for (let i = 1; i < CONE_TABLE.length; i++) {
    if (h <= CONE_TABLE[i][0]) {
      const [h0, r0] = CONE_TABLE[i - 1];
      const [h1, r1] = CONE_TABLE[i];
      return r0 + ((r1 - r0) * (h - h0)) / (h1 - h0);
    }
  }
  return CONE_TABLE[CONE_TABLE.length - 1][1];
}

export interface ConePoint {
  lat: number;
  lon: number;
  /** lead time in hours (0 = now) */
  lead: number;
}

/** Polygon ring (lon/lat) around a forecast track with growing radius. */
export function conePolygon(pts: ConePoint[]): [number, number][] | null {
  if (pts.length < 2) return null;
  const n = pts.length;
  const brg: number[] = pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    return bearing(a.lat, a.lon, b.lat, b.lon);
  });
  const rad = pts.map((p) => coneRadiusNm(p.lead));
  const ring: [number, number][] = [];
  for (let i = 0; i < n; i++) ring.push(destination(pts[i].lat, pts[i].lon, brg[i] - 90, rad[i]));
  for (let a = -75; a <= 75; a += 15)
    ring.push(destination(pts[n - 1].lat, pts[n - 1].lon, brg[n - 1] + a, rad[n - 1]));
  for (let i = n - 1; i >= 0; i--) ring.push(destination(pts[i].lat, pts[i].lon, brg[i] + 90, rad[i]));
  for (let a = 105; a <= 255; a += 15)
    ring.push(destination(pts[0].lat, pts[0].lon, brg[0] + a, rad[0]));
  ring.push(ring[0]);
  return ring;
}

const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export function compass(deg: number): string {
  return COMPASS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
}
