import { feature } from 'topojson-client';
import type { Feature, FeatureCollection } from 'geojson';
// 110 m Natural Earth land, bundled so the base map works offline.
import topo from 'world-atlas/land-110m.json';

const t = topo as any;
const f = feature(t, t.objects.land) as unknown as Feature | FeatureCollection;
export const landGeo: FeatureCollection =
  f.type === 'FeatureCollection' ? f : { type: 'FeatureCollection', features: [f] };

/** Polygons as arrays of rings (outer + holes), lon/lat. */
export const landPolygons: number[][][][] = [];
for (const ft of landGeo.features) {
  const g = ft.geometry;
  if (g.type === 'Polygon') landPolygons.push(g.coordinates as number[][][]);
  else if (g.type === 'MultiPolygon') for (const p of g.coordinates) landPolygons.push(p as number[][][]);
}
