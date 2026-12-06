import type { Model, Storm } from '../types';
import { D2R, wrapLon } from './geo';
import { blendGrids, emptyGrid, sample, type Grid } from './grid';
import { peekGrid } from './windSource';
import { fixAt, stormHour } from './storms';

interface Vortex {
  lat: number;
  lon: number;
  cosLat: number;
  vmax: number; // m/s
  rm: number; // km, radius of max wind (display scale)
  dp: number; // hPa deficit
  sh: boolean;
}

const KT_TO_MS = 0.514444;

/**
 * The atmosphere the renderers sample: a blended background grid plus analytic
 * vortices for every storm, so storms stay sharp at any zoom and move smoothly
 * between timeline steps.
 */
export class Field {
  g: Grid = emptyGrid();
  vort: Vortex[] = [];
  u = 0;
  v = 0;
  private key = '';

  update(effHour: number, model: Model, storms: Storm[], t0: number): void {
    const h0 = Math.floor(effHour);
    const f = effHour - h0;
    const a = peekGrid(h0, model);
    const b = peekGrid(h0 + 1, model);
    blendGrids(this.g, a, b, f);
    this.key = `${h0}:${f.toFixed(3)}`;
    this.vort = storms.map((s) => {
      const fx = fixAt(s, stormHour(s, effHour, t0));
      return {
        lat: fx.lat,
        lon: fx.lon,
        cosLat: Math.cos(fx.lat * D2R),
        vmax: fx.wind * KT_TO_MS,
        rm: Math.max(45, 120 - fx.wind * 0.45),
        dp: Math.max(0, 1013 - fx.pressure),
        sh: fx.lat < 0,
      };
    });
  }

  /** wind at (lon, lat) → this.u / this.v in m/s */
  uv(lon: number, lat: number): void {
    let u = sample(this.g.u, lon, lat);
    let v = sample(this.g.v, lon, lat);
    for (let i = 0; i < this.vort.length; i++) {
      const s = this.vort[i];
      const dyD = lat - s.lat;
      if (dyD > 9 || dyD < -9) continue;
      const dxD = wrapLon(lon - s.lon);
      if (dxD * s.cosLat > 9 || dxD * s.cosLat < -9) continue;
      const dx = dxD * 111.2 * s.cosLat;
      const dy = dyD * 111.2;
      let r = Math.hypot(dx, dy);
      if (r > 800) continue;
      if (r < 1) r = 1;
      let vt = s.vmax * (r < s.rm ? r / s.rm : Math.pow(s.rm / r, 0.55));
      if (r > 450) vt *= Math.exp(-(((r - 450) / 250) ** 2));
      const vr = -0.3 * vt; // inflow
      const tx = s.sh ? dy / r : -dy / r;
      const ty = s.sh ? -dx / r : dx / r;
      u += vt * tx + (vr * dx) / r;
      v += vt * ty + (vr * dy) / r;
    }
    this.u = u;
    this.v = v;
  }

  temp(lon: number, lat: number): number {
    return sample(this.g.temp, lon, lat);
  }

  pres(lon: number, lat: number): number {
    let p = sample(this.g.pres, lon, lat);
    for (let i = 0; i < this.vort.length; i++) {
      const s = this.vort[i];
      const dyD = lat - s.lat;
      if (dyD > 10 || dyD < -10) continue;
      const dxD = wrapLon(lon - s.lon);
      if (dxD * s.cosLat > 10 || dxD * s.cosLat < -10) continue;
      const r = Math.hypot(dxD * 111.2 * s.cosLat, dyD * 111.2);
      p -= s.dp * Math.exp(-Math.pow(r / (s.rm * 4.2), 1.15));
    }
    return p;
  }

  /** significant wave height (m) from local wind speed + a slow swell term */
  wave(lon: number, lat: number): number {
    this.uv(lon, lat);
    const U = Math.hypot(this.u, this.v);
    const swell = 0.7 + 0.5 * Math.sin(lon * D2R * 4 + lat * D2R * 3) * Math.cos(lat * D2R);
    return swell + 14 * Math.tanh((0.0235 * U * U) / 14);
  }

  get stamp(): string {
    return this.key;
  }
}

/** Shared instance + a tiny clock that eases toward the selected timeline hour. */
class FieldClock {
  field = new Field();
  effHour = 0;
  target = 0;
  model: Model = 'GFS';
  storms: Storm[] = [];
  t0 = 0;
  version = 0;
  private dirty = true;
  private listeners = new Set<() => void>();

  set(target: number, model: Model, storms: Storm[], t0: number): void {
    if (target !== this.target || model !== this.model || storms !== this.storms || t0 !== this.t0) this.dirty = true;
    this.target = target;
    this.model = model;
    this.storms = storms;
    this.t0 = t0;
  }

  tick(dtMs: number, instant: boolean): void {
    const d = this.target - this.effHour;
    if (Math.abs(d) > 1e-3) {
      const tau = Math.abs(d) > 8 ? 45 : 120; // glide fast over long scrubs, cross-fade over 1 h steps
      this.effHour = instant ? this.target : this.effHour + d * (1 - Math.exp(-dtMs / tau));
      if (Math.abs(this.target - this.effHour) < 0.004) this.effHour = this.target;
      this.dirty = true;
    }
    if (this.dirty) {
      this.dirty = false;
      this.field.update(this.effHour, this.model, this.storms, this.t0);
      this.version++;
      this.listeners.forEach((l) => l());
    }
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  invalidate(): void {
    this.dirty = true;
  }
}

export const clock = new FieldClock();
