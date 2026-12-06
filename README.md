# Eyewall — real-time hurricane tracker

Full-screen map with an animated wind field, floating glass panels, a storm tracker and a forecast timeline.
React 18 · TypeScript · Tailwind 3 · MapLibre GL JS · Zustand · Framer Motion · d3-scale · Vite.

```bash
npm install
npm run dev        # http://localhost:5173  (demo data, works offline)
npm run build      # type-check + production build into dist/
```

## Rename / re-brand
Edit `src/brand.ts` (name, tagline, data-source line). Colours are in `tailwind.config.js`, `src/index.css` and `src/lib/colors.ts`.

## Deploy to Vercel
`vercel` (or import the repo). `vercel.json` is already set up; the `api/` folder becomes serverless functions.

| Endpoint | What it does | Config |
|---|---|---|
| `/api/storms` | NOAA NHC `CurrentStorms.json` → app format (Atlantic, E./Central Pacific). Cached 10 min. | none |
| `/api/wind?hour=N` | Proxy for a pre-built GFS `grib2json` feed (10 m U/V wind). Cached 6 h. | `WIND_GRID_URL` |

Without these endpoints (or offline) the app falls back to: last IndexedDB cache → built-in demo storms and a synthetic wind field.

## What is real and what is demo
- **Live:** active-storm positions/intensity from NHC (via `/api/storms`).
- **Not included yet:** NHC *forecast tracks/cones* (GIS products) and **JTWC** (no public JSON feed) — the UI shows "no forecast track" for live storms; demo storms have full tracks and cones. Add parsers in `api/storms.ts`.
- **Wind:** synthetic planetary-wave background + analytic storm vortices unless `WIND_GRID_URL` is set. Temperature, pressure and wave layers are derived from the same synthetic field (labelled "demo field" in the legend).
- **Radar:** RainViewer tiles. **Satellite:** NASA GIBS MODIS true colour. **Basemap:** bundled Natural Earth (offline) + OpenFreeMap vector tiles when reachable.

## Layout of the code
- `src/lib/windRenderer.ts` — canvas particles (6–15 k, 60–120-frame life, 0.92 trail, speed-coloured, adaptive count)
- `src/lib/field.ts` — blended grid + vortices, eased toward the timeline hour
- `src/lib/stormLayers.ts` — markers, tracks (draw-in), cone, hover tooltips
- `src/components/*` — top bar, layer menu, storm panel, mobile bottom sheet, timeline, legend

Not for navigation or life-safety decisions; follow NHC/JTWC and local authorities.
