import type { Map as MLMap } from 'maplibre-gl';
import { clock } from './field';
import { windScale } from './colors';
import { MS_TO_KT } from './units';
import { projX, projY, readView, unprojLat, unprojLon } from './mapInstance';
import { D2R } from './geo';
import type { Density } from '../store';

const SPEED_BUCKETS = 16;
const ALPHA_LEVELS = [0.2, 0.45, 0.75];
const PX_PER_MS = 0.1; // pixels advected per frame per m/s
const MAX_STEP = 5; // px per frame cap
const TRAIL = 0.92; // previous frame is kept at 0.92 alpha
const MAX_PARTICLES = 15000;

export interface RendererOpts {
  mobile: boolean;
  density: Density;
  reduced: boolean;
}

/** Canvas-2D wind particles advected through the shared Field. */
export class WindRenderer {
  private ctx: CanvasRenderingContext2D;
  private lng = new Float32Array(MAX_PARTICLES);
  private lat = new Float32Array(MAX_PARTICLES);
  private age = new Uint16Array(MAX_PARTICLES);
  private maxAge = new Uint16Array(MAX_PARTICLES);
  private n = 0;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private raf = 0;
  private last = 0;
  private active = false;
  private perf = 1;
  private acc = 0;
  private frames = 0;
  private opts: RendererOpts = { mobile: false, density: 'auto', reduced: false };
  private colors: string[];
  private ro: ResizeObserver;
  private onMoveEnd = () => this.opts.reduced && this.active && this.snapshot();
  private onResize = () => this.resize();

  constructor(private canvas: HTMLCanvasElement, private map: MLMap) {
    this.ctx = canvas.getContext('2d', { alpha: true })!;
    this.colors = Array.from({ length: SPEED_BUCKETS }, (_, i) => windScale(((i + 0.5) / SPEED_BUCKETS) * 70));
    this.ro = new ResizeObserver(this.onResize);
    this.ro.observe(canvas);
    map.on('moveend', this.onMoveEnd);
    this.resize();
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.map.off('moveend', this.onMoveEnd);
  }

  configure(o: RendererOpts): void {
    const reducedChanged = o.reduced !== this.opts.reduced;
    this.opts = o;
    if (reducedChanged && this.active) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      if (o.reduced) this.snapshot();
      else this.start();
    }
  }

  setActive(a: boolean): void {
    if (a === this.active) return;
    this.active = a;
    if (a) {
      this.clear();
      this.opts.reduced ? this.snapshot() : this.start();
    } else {
      // let the CSS fade-out (300 ms) finish, then stop
      setTimeout(() => {
        if (!this.active) {
          cancelAnimationFrame(this.raf);
          this.raf = 0;
          this.clear();
        }
      }, 340);
    }
  }

  private clear(): void {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private resize(): void {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = w;
    this.h = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.reseed();
    if (this.active && this.opts.reduced) this.snapshot();
  }

  /** 6 000 – 15 000 particles by zoom, scaled by viewport, density setting, device speed; −60 % on mobile. */
  private targetCount(): number {
    const z = this.map.getZoom();
    let c = 6000 + ((Math.min(10, Math.max(2, z)) - 2) / 8) * 9000;
    c *= Math.min(1.25, Math.max(0.5, (this.w * this.h) / (1280 * 800)));
    c = Math.min(MAX_PARTICLES, Math.max(6000, c));
    if (this.opts.density === 'low') c *= 0.6;
    if (this.opts.density === 'high') c *= 1.2;
    if (this.opts.mobile) c *= 0.4;
    return Math.round(Math.min(MAX_PARTICLES, c * this.perf));
  }

  private spawn(i: number, randomAge: boolean): void {
    const view = readView(this.map, this.w, this.h);
    this.lng[i] = unprojLon(view, Math.random() * this.w);
    this.lat[i] = unprojLat(view, Math.random() * this.h);
    this.maxAge[i] = 60 + Math.floor(Math.random() * 61);
    this.age[i] = randomAge ? Math.floor(Math.random() * this.maxAge[i]) : 0;
  }

  private reseed(): void {
    this.n = this.targetCount();
    for (let i = 0; i < this.n; i++) this.spawn(i, true);
  }

  private start(): void {
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  /** Reduced motion: paint a still streamline snapshot instead of animating. */
  private snapshot(): void {
    this.clear();
    this.reseed();
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    for (let k = 0; k < 14; k++) this.step(false);
  }

  private frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    if (document.hidden) return;
    const dt = now - this.last;
    this.last = now;
    // adaptive performance
    this.acc += dt;
    if (++this.frames === 45) {
      const avg = this.acc / 45;
      if (avg > 26 && this.perf > 0.36) this.perf *= 0.85;
      else if (avg < 18 && this.perf < 1) this.perf = Math.min(1, this.perf * 1.06);
      this.acc = 0;
      this.frames = 0;
      const want = this.targetCount();
      if (Math.abs(want - this.n) > 400) this.setCount(want);
    }
    this.step(true);
  };

  private setCount(c: number): void {
    const old = this.n;
    this.n = Math.min(MAX_PARTICLES, c);
    for (let i = old; i < this.n; i++) this.spawn(i, true);
  }

  private step(fade: boolean): void {
    const { ctx, w, h } = this;
    if (!w || !h) return;
    const moving = this.map.isMoving();
    if (moving) ctx.clearRect(0, 0, w, h);
    else if (fade) {
      ctx.globalCompositeOperation = 'destination-in';
      ctx.fillStyle = `rgba(0,0,0,${TRAIL})`;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    const view = readView(this.map, w, h);
    const field = clock.field;
    const ws = view.ws;
    const paths: (Path2D | null)[] = new Array(SPEED_BUCKETS * ALPHA_LEVELS.length).fill(null);

    for (let i = 0; i < this.n; i++) {
      if (this.age[i] >= this.maxAge[i]) this.spawn(i, false);
      field.uv(this.lng[i], this.lat[i]);
      const sp = Math.hypot(field.u, field.v);
      if (sp < 0.15) {
        this.age[i] = this.maxAge[i];
        continue;
      }
      let k = PX_PER_MS;
      if (sp * k > MAX_STEP) k = MAX_STEP / sp;
      const dx = field.u * k;
      const dy = -field.v * k;
      this.lng[i] += (dx / ws) * 360;
      const la = this.lat[i];
      this.lat[i] = la - (360 * Math.cos(la * D2R) * dy) / ws;
      this.age[i]++;
      const x = projX(view, this.lng[i]);
      const y = projY(view, this.lat[i]);
      if (x < -10 || x > w + 10 || y < -10 || y > h + 10 || this.lat[i] > 84 || this.lat[i] < -84) {
        this.age[i] = this.maxAge[i];
        continue;
      }
      const a = this.age[i];
      const life = Math.min(a / 12, 1) * Math.min((this.maxAge[i] - a) / 12, 1);
      const ai = life < 0.35 ? 0 : life < 0.75 ? 1 : 2;
      const ci = Math.min(SPEED_BUCKETS - 1, Math.floor(((sp * MS_TO_KT) / 70) * SPEED_BUCKETS));
      const b = ci * 3 + ai;
      let p = paths[b];
      if (!p) p = paths[b] = new Path2D();
      p.moveTo(x - dx, y - dy);
      p.lineTo(x, y);
    }

    ctx.lineWidth = this.opts.mobile ? 1.15 : 1;
    ctx.lineCap = 'round';
    for (let b = 0; b < paths.length; b++) {
      const p = paths[b];
      if (!p) continue;
      ctx.strokeStyle = this.colors[Math.floor(b / 3)];
      ctx.globalAlpha = ALPHA_LEVELS[b % 3];
      ctx.stroke(p);
    }
    ctx.globalAlpha = 1;
  }
}
