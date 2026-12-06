import type { Map as MLMap } from 'maplibre-gl';
import { buildLUT, presScale, tempScale, waveScale } from './colors';
import { clock } from './field';
import { projX, projY, readView, unprojLat, unprojLon } from './mapInstance';
import { landPolygons } from './land';
import { scalarSampler, type ScalarKey } from './scalarSource';
import { useStore } from '../store';

export type ScalarLayer = 'temperature' | 'pressure' | 'waves';

const CELL = 6; // CSS px per sampled cell; the browser smooths the upscale
const DEF = {
  temperature: { lo: -40, hi: 45, scale: tempScale },
  pressure: { lo: 940, hi: 1040, scale: presScale },
  waves: { lo: 0, hi: 12, scale: waveScale },
} as const;
const luts: Partial<Record<ScalarLayer, Uint8ClampedArray>> = {};
const lut = (l: ScalarLayer) => (luts[l] ??= buildLUT(DEF[l].scale, DEF[l].lo, DEF[l].hi));

const KEY: Record<ScalarLayer, ScalarKey> = { temperature: 'temp', pressure: 'pres', waves: 'wave' };
let small: HTMLCanvasElement | null = null;

export function drawScalar(canvas: HTMLCanvasElement, map: MLMap, layer: ScalarLayer): void {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const cols = Math.ceil(w / CELL);
  const rows = Math.ceil(h / CELL);
  small ??= document.createElement('canvas');
  small.width = cols;
  small.height = rows;
  const sctx = small.getContext('2d')!;
  const img = sctx.createImageData(cols, rows);
  const view = readView(map, w, h);
  const field = clock.field;
  const L = lut(layer);
  const { lo, hi } = DEF[layer];
    // live GFS data when available, otherwise the synthetic field
  const live = scalarSampler(KEY[layer], useStore.getState().hour);
  for (let r = 0; r < rows; r++) {
    const lat = unprojLat(view, r * CELL + CELL / 2);
    for (let c = 0; c < cols; c++) {
      const lon = unprojLon(view, c * CELL + CELL / 2);
            const v = live
        ? live(lon, lat)
        : layer === 'temperature'
          ? field.temp(lon, lat)
          : layer === 'pressure'
            ? field.pres(lon, lat)
            : field.wave(lon, lat);
      if (layer === 'waves' && (lat > 60 || lat < -60)) continue; 
      if (v !== v) continue; // no data (e.g. land in the wave grid): leave the pixel transparent
      let t = (v - lo) / (hi - lo);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const li = Math.round(t * 255) * 3;
      const o = (r * cols + c) * 4;
      img.data[o] = L[li];
      img.data[o + 1] = L[li + 1];
      img.data[o + 2] = L[li + 2];
      img.data[o + 3] = 255;
    }
  }
  sctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, cols * CELL, rows * CELL);

  if (layer === 'waves') {
    // waves only exist over water: punch the (bundled) land out of the layer
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    const copies = view.ws < w * 1.1 ? [-1, 0, 1] : [0];
    for (const k of copies) {
      ctx.beginPath();
      for (const poly of landPolygons) {
                for (const ring of poly) {
          let lonU = 0;
          for (let i = 0; i < ring.length; i++) {
            let lon = ring[i][0];
            if (i) {
              // jaga kesinambungan di garis bujur ±180° supaya tidak ada garis melintasi peta
              while (lon - lonU > 180) lon -= 360;
              while (lon - lonU < -180) lon += 360;
            }
            lonU = lon;
            const x = ((lon + 180) / 360 + k - view.cx) * view.ws + w / 2;
            const y = projY(view, ring[i][1]);
            i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          }
          ctx.closePath();
        }
      }
      ctx.fill('evenodd');
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  void projX;
}
