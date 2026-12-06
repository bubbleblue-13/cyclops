import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// MapLibre 6 ships its worker as a separate file; let Vite fingerprint it and tell MapLibre where it lives.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

maplibregl.setWorkerUrl(workerUrl);
import { useStore } from '../store';
import { buildStyle } from '../lib/mapStyle';
import { setMap } from '../lib/mapInstance';
import { StormLayers } from '../lib/stormLayers';
import { setRaster } from '../lib/rasterLayers';

const WATCHED = new Set(['omt', 'radar', 'satellite']);

export default function MapView() {
  const el = useRef<HTMLDivElement>(null);
  const layer = useStore((s) => s.layer);
  const mapReady = useStore((s) => s.mapReady);

  useEffect(() => {
    const map = new maplibregl.Map({
      container: el.current!,
      style: buildStyle(),
      center: [-62, 22],
      zoom: 3.4,
      minZoom: 2,
      maxZoom: 10,
      renderWorldCopies: true,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      maxPitch: 0,
      fadeDuration: 150,
    });
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    map.dragPan.enable({ linearity: 0.25, deceleration: 2400, maxSpeed: 1600 }); // smooth inertia
    map.addControl(new maplibregl.AttributionControl({ compact: false, customAttribution: '© OpenStreetMap contributors' }), 'bottom-right');

    let storms: StormLayers | null = null;
    map.on('load', () => {
      setMap(map);
      storms = new StormLayers(map);
      useStore.setState({ mapReady: true });
    });
    map.on('dataloading', (e) => {
      const id = (e as unknown as { sourceId?: string }).sourceId;
      if (id && WATCHED.has(id)) useStore.setState({ tilesLoading: true });
    });
    map.on('idle', () => useStore.setState({ tilesLoading: false }));
    map.on('error', () => useStore.setState({ tilesLoading: false })); // offline tiles just stay blank
    // exposed for debugging / automated tests
    (window as unknown as { __map?: maplibregl.Map }).__map = map;

    return () => {
      storms?.destroy();
      setMap(null);
      useStore.setState({ mapReady: false });
      map.remove();
    };
  }, []);

  // Raster overlays (radar, satellite) cross-fade in/out
  useEffect(() => {
    if (!mapReady) return;
    const map = (window as unknown as { __map?: maplibregl.Map }).__map;
    if (!map) return;
    void setRaster(map, layer === 'radar' || layer === 'satellite' ? layer : null);
  }, [layer, mapReady]);

  return <div ref={el} className="absolute inset-0" role="application" aria-label="Interactive storm map" />;
}
