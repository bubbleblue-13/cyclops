import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { getMap } from '../lib/mapInstance';
import { clock } from '../lib/field';
import { drawScalar, type ScalarLayer } from '../lib/scalarRenderer';
import { setScalarListener } from '../lib/scalarSource';

const SCALARS: ScalarLayer[] = ['temperature', 'pressure', 'waves'];

/** Two stacked canvases so switching between scalar layers cross-fades (300 ms). */
export default function ScalarCanvas() {
  const layer = useStore((s) => s.layer);
  const mapReady = useStore((s) => s.mapReady);
  const a = useRef<HTMLCanvasElement>(null);
  const b = useRef<HTMLCanvasElement>(null);
  const [front, setFront] = useState<'a' | 'b'>('a');
  const frontRef = useRef<'a' | 'b'>('a');
  const frontLayer = useRef<ScalarLayer | null>(null);
  const scalar = SCALARS.includes(layer as ScalarLayer) ? (layer as ScalarLayer) : null;

  // switching layer → draw onto the hidden canvas, then swap
  useEffect(() => {
    const map = getMap();
    if (!mapReady || !map) return;
    if (scalar && scalar !== frontLayer.current) {
      const next = frontRef.current === 'a' ? 'b' : 'a';
      const cv = (next === 'a' ? a : b).current;
      if (cv) drawScalar(cv, map, scalar);
      frontRef.current = next;
      frontLayer.current = scalar;
      setFront(next);
    } else if (!scalar) {
      frontLayer.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scalar, mapReady]);

  // keep the visible one fresh while panning / zooming / scrubbing time
  useEffect(() => {
    const map = getMap();
    if (!mapReady || !map) return;
    let queued = 0;
    const redraw = () => {
      if (queued) return;
      queued = requestAnimationFrame(() => {
        queued = 0;
        const l = frontLayer.current;
        const cv = (frontRef.current === 'a' ? a : b).current;
        if (l && cv) drawScalar(cv, map, l);
      });
    };
    map.on('move', redraw);
    map.on('resize', redraw);
    const off = clock.subscribe(redraw);
    setScalarListener(redraw); // a live frame just arrived
    return () => {
      map.off('move', redraw);
      map.off('resize', redraw);
      off();
      setScalarListener(null);
      cancelAnimationFrame(queued);
    };
  }, [mapReady]);

  const op = (which: 'a' | 'b') => (scalar && front === which ? 0.66 : 0);
  return (
    <>
      <canvas ref={a} className="overlay-canvas" style={{ opacity: op('a') }} aria-hidden="true" />
      <canvas ref={b} className="overlay-canvas" style={{ opacity: op('b') }} aria-hidden="true" />
    </>
  );
}
