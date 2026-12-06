import { useEffect, useRef } from 'react';
import { useStore } from '../store';
import { getMap } from '../lib/mapInstance';
import { WindRenderer } from '../lib/windRenderer';
import { useMedia, usePrefersReducedMotion } from '../lib/motion';

export default function WindCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  const rend = useRef<WindRenderer | null>(null);
  const mapReady = useStore((s) => s.mapReady);
  const layer = useStore((s) => s.layer);
  const density = useStore((s) => s.density);
  const mobile = useMedia('(max-width: 767px)');
  const reduced = usePrefersReducedMotion();
  const active = layer === 'wind' || layer === 'hurricanes';

  useEffect(() => {
    const map = getMap();
    if (!mapReady || !map || !ref.current) return;
    const r = new WindRenderer(ref.current, map);
    rend.current = r;
    r.configure({ mobile, density, reduced });
    r.setActive(active);
    return () => {
      r.destroy();
      rend.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady]);

  useEffect(() => {
    rend.current?.configure({ mobile, density, reduced });
  }, [mobile, density, reduced]);

  useEffect(() => {
    rend.current?.setActive(active);
  }, [active, mapReady]);

  return <canvas ref={ref} className="overlay-canvas" style={{ opacity: active ? 0.85 : 0 }} aria-hidden="true" />;
}
