import type { StyleSpecification } from 'maplibre-gl';
import { landGeo } from './land';

export const C = {
  ocean: '#0B1620',
  land: '#1A2733',
  coast: '#2F4254',
  label: '#6F8294',
  border: '#27384A',
};

const FONT = ['Noto Sans Regular'];
const NAME = ['coalesce', ['get', 'name:en'], ['get', 'name']];

/**
 * Dark, low-saturation basemap. Land + coastlines come from a bundled 110 m
 * Natural Earth file (works offline); when OpenFreeMap vector tiles are reachable
 * they take over above zoom 4 for accurate coasts, borders and minimal labels.
 */
export function buildStyle(): StyleSpecification {
  return {
    version: 8,
    name: 'eyewall-dark',
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      land: { type: 'geojson', data: landGeo },
      omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': C.ocean } },
      { id: 'land-fill', type: 'fill', source: 'land', paint: { 'fill-color': C.land } },
      {
        id: 'land-line',
        type: 'line',
        source: 'land',
        paint: {
          'line-color': C.coast,
          'line-width': 0.7,
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 4, 1, 5.5, 0],
        },
      },
      { id: 'omt-landcover', type: 'fill', source: 'omt', 'source-layer': 'landcover', minzoom: 4, paint: { 'fill-color': C.land } },
      { id: 'omt-landuse', type: 'fill', source: 'omt', 'source-layer': 'landuse', minzoom: 5, paint: { 'fill-color': C.land } },
      { id: 'omt-water', type: 'fill', source: 'omt', 'source-layer': 'water', minzoom: 4, paint: { 'fill-color': C.ocean } },
      {
        id: 'omt-coast',
        type: 'line',
        source: 'omt',
        'source-layer': 'water',
        minzoom: 4,
        paint: { 'line-color': C.coast, 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.6, 9, 1.1] },
      },
      {
        id: 'omt-border',
        type: 'line',
        source: 'omt',
        'source-layer': 'boundary',
        minzoom: 2,
        filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
        paint: { 'line-color': C.border, 'line-width': 0.8, 'line-dasharray': [3, 2] },
      },
      {
        id: 'label-country',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'place',
        minzoom: 2,
        maxzoom: 7,
        filter: ['==', ['get', 'class'], 'country'],
        layout: {
          'text-field': NAME as never,
          'text-font': FONT,
          'text-size': ['interpolate', ['linear'], ['zoom'], 2, 10, 6, 13],
          'text-transform': 'uppercase',
          'text-letter-spacing': 0.12,
          'text-max-width': 8,
        },
        paint: { 'text-color': C.label, 'text-halo-color': C.ocean, 'text-halo-width': 1.2, 'text-opacity': 0.8 },
      },
      {
        id: 'label-city',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'place',
        minzoom: 4,
        filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
        layout: {
          'text-field': NAME as never,
          'text-font': FONT,
          'text-size': ['interpolate', ['linear'], ['zoom'], 4, 10, 9, 12],
          'text-max-width': 7,
          'symbol-sort-key': ['get', 'rank'] as never,
        },
        paint: { 'text-color': C.label, 'text-halo-color': C.ocean, 'text-halo-width': 1.2, 'text-opacity': 0.85 },
      },
    ],
  } as StyleSpecification;
}
