import { useEffect, useState } from 'react';
import { Link } from './Router';

interface LiveStorm {
  id: string;
  name: string;
  basin: string;
  past: { wind: number }[];
}

const BASIN: Record<string, string> = {
  AL: 'North Atlantic',
  EP: 'Eastern Pacific',
  WP: 'Northwest Pacific',
  IO: 'North Indian Ocean',
  SH: 'Southern Hemisphere',
};

const windOf = (s: LiveStorm) => s.past[s.past.length - 1]?.wind ?? 0;

/**
 * Live strip under the header. Shows facts only (name, ocean, wind), not a Watch/Warning/Emergency level:
 * the level needs lead time and exposure data that CYCLOPS does not compute yet.
 * Tip: open the site with  /?recent=1  to test outside cyclone season (the API then returns a recent storm).
 */
export default function ActiveStormBanner() {
  const [storms, setStorms] = useState<LiveStorm[] | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/api/storms' + window.location.search, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: { storms?: LiveStorm[] }) => setStorms(j.storms ?? []))
      .catch(() => {
        /* offline or API unavailable: show nothing rather than a wrong message */
      });
    return () => ctrl.abort();
  }, []);

  if (storms === null) return null;

  if (storms.length === 0) {
    return (
      <div className="cy-live calm" role="status">
        <span className="tag">LIVE</span>
        <span style={{ flex: '1 1 320px' }}>No active tropical cyclones right now.</span>
        <Link to="/tracker">Open the tracker →</Link>
      </div>
    );
  }

  const top = [...storms].sort((a, b) => windOf(b) - windOf(a))[0];
  const kt = Math.round(windOf(top));
  const kmh = Math.round(windOf(top) * 1.852);
  const more = storms.length - 1;

  return (
    <div className="cy-live" role="status">
      <span className="tag">LIVE</span>
      <span style={{ flex: '1 1 320px' }}>
        <b>{top.name}</b> · {BASIN[top.basin] ?? top.basin} · winds {kmh} km/h ({kt} kt)
        {more > 0 ? ` · +${more} more active ${more === 1 ? 'storm' : 'storms'}` : ''}
      </span>
      <Link to="/tracker">See it on the map →</Link>
    </div>
  );
}