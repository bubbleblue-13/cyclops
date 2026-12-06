import type { Map as MLMap } from 'maplibre-gl';
import { useStore } from '../store';

type RasterId = 'radar' | 'satellite';
const FADE = 300;
let radarUrl: string | null = null;
let radarFailed = false;

function gibsDate(): string {
  // GIBS true-colour mosaics are complete for "yesterday" (UTC)
  const d = new Date(Date.now() - 36 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
}

async function radarTiles(): Promise<string | null> {
  if (radarUrl || radarFailed) return radarUrl;
  try {
    const r = await fetch('https://api.rainviewer.com/public/weather-maps.json');
    const j = await r.json();
    const frame = j.radar?.past?.[j.radar.past.length - 1];
    if (!frame) throw new Error('no frames');
    radarUrl = `${j.host}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`;
  } catch {
    radarFailed = true;
    useStore.getState().showToast('Radar tiles are unavailable right now.');
  }
  return radarUrl;
}

async function ensure(map: MLMap, id: RasterId): Promise<boolean> {
  if (map.getLayer(id)) return true;
  let tiles: string | null;
  let attribution: string;
  let maxzoom = 10;
  if (id === 'radar') {
    tiles = await radarTiles();
    attribution = 'RainViewer';
  } else {
    tiles = `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/${gibsDate()}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`;
    attribution = 'NASA EOSDIS GIBS';
    maxzoom = 9;
  }
  if (!tiles || map.getLayer(id)) return !!tiles;
  map.addSource(id, { type: 'raster', tiles: [tiles], tileSize: 256, maxzoom, attribution });
  map.addLayer(
    { id, type: 'raster', source: id, paint: { 'raster-opacity': 0, 'raster-opacity-transition': { duration: FADE, delay: 0 }, 'raster-fade-duration': 0 } },
    map.getLayer('label-country') ? 'label-country' : undefined,
  );
  return true;
}

/** Cross-fade the raster overlays so that only `active` is visible. */
export async function setRaster(map: MLMap, active: RasterId | null): Promise<void> {
  for (const id of ['radar', 'satellite'] as RasterId[]) {
    if (id !== active && map.getLayer(id)) map.setPaintProperty(id, 'raster-opacity', 0);
  }
  if (!active) return;
  if (await ensure(map, active)) {
    // the user may have switched layers while tiles/metadata were loading
    const cur = useStore.getState().layer;
    if (cur !== active) return;
    // next frame so the 0 → value transition actually runs on a fresh layer
    requestAnimationFrame(() => map.getLayer(active) && map.setPaintProperty(active, 'raster-opacity', active === 'radar' ? 0.85 : 0.9));
  }
}
