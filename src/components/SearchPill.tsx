import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MapPin, Search, X } from 'lucide-react';
import { useStore } from '../store';
import { flyToPlace } from '../lib/mapInstance';
import { categoryOf } from '../lib/colors';
import { nowFix } from '../lib/storms';

interface Hit {
  key: string;
  kind: 'storm' | 'place';
  label: string;
  sub: string;
  lat: number;
  lon: number;
  id?: string;
  color?: string;
}

// Offline fallback when the geocoder is unreachable
const CITIES: [string, string, number, number][] = [
  ['Miami', 'Florida, US', 25.76, -80.19], ['New Orleans', 'Louisiana, US', 29.95, -90.07], ['Houston', 'Texas, US', 29.76, -95.37],
  ['San Juan', 'Puerto Rico', 18.47, -66.11], ['Havana', 'Cuba', 23.13, -82.38], ['Kingston', 'Jamaica', 17.97, -76.79],
  ['Nassau', 'Bahamas', 25.05, -77.36], ['Cancún', 'Mexico', 21.16, -86.85], ['Acapulco', 'Mexico', 16.85, -99.88],
  ['Manila', 'Philippines', 14.6, 120.98], ['Taipei', 'Taiwan', 25.03, 121.57], ['Tokyo', 'Japan', 35.68, 139.69],
  ['Okinawa', 'Japan', 26.21, 127.68], ['Hong Kong', 'China', 22.32, 114.17], ['Hanoi', 'Vietnam', 21.03, 105.85],
  ['Mumbai', 'India', 19.08, 72.88], ['Chennai', 'India', 13.08, 80.27], ['Dhaka', 'Bangladesh', 23.81, 90.41],
  ['Perth', 'Australia', -31.95, 115.86], ['Brisbane', 'Australia', -27.47, 153.03], ['Noumea', 'New Caledonia', -22.27, 166.45],
  ['Port Louis', 'Mauritius', -20.16, 57.5], ['Honolulu', 'Hawaii, US', 21.31, -157.86], ['Lisbon', 'Portugal', 38.72, -9.14],
];

export default function SearchPill() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [hits, setHits] = useState<Hit[]>([]);
  const [active, setActive] = useState(0);
  const storms = useStore((s) => s.storms);
  const select = useStore((s) => s.select);
  const wrap = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    const term = q.trim().toLowerCase();
    if (term.length < 2) {
      setHits([]);
      return;
    }
    const stormHits: Hit[] = storms
      .filter((s) => s.name.toLowerCase().includes(term) || s.id.toLowerCase().includes(term))
      .map((s) => {
        const f = nowFix(s);
        return { key: `s-${s.id}`, kind: 'storm', label: s.name, sub: `Storm · ${s.id}`, lat: f.lat, lon: f.lon, id: s.id, color: categoryOf(f.wind).color };
      });
    const local: Hit[] = CITIES.filter(([n]) => n.toLowerCase().startsWith(term))
      .slice(0, 4)
      .map(([n, sub, lat, lon]) => ({ key: `c-${n}`, kind: 'place', label: n, sub, lat, lon }));
    setHits([...stormHits, ...local]);

    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q.trim())}&count=5&language=en&format=json`,
          { signal: ctrl.signal },
        );
        const j = (await r.json()) as { results?: { id: number; name: string; admin1?: string; country?: string; latitude: number; longitude: number }[] };
        const remote: Hit[] = (j.results ?? []).map((p) => ({
          key: `g-${p.id}`,
          kind: 'place',
          label: p.name,
          sub: [p.admin1, p.country].filter(Boolean).join(', '),
          lat: p.latitude,
          lon: p.longitude,
        }));
        setHits([...stormHits, ...(remote.length ? remote : local)]);
      } catch {
        /* offline or aborted: keep local results */
      }
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, storms]);

  useEffect(() => {
    const down = (e: PointerEvent) => wrap.current && !wrap.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', down);
    return () => document.removeEventListener('pointerdown', down);
  }, []);

  const choose = (h: Hit) => {
    setOpen(false);
    setQ('');
    (document.activeElement as HTMLElement | null)?.blur();
    if (h.kind === 'storm' && h.id) select(h.id);
    else flyToPlace(h.lon, h.lat, 6);
  };

  const showList = open && q.trim().length >= 2;
  return (
    <div ref={wrap} className="pointer-events-auto relative w-full">
      <div className="glass flex h-11 items-center gap-2 !rounded-full px-3.5">
        <Search size={17} className="flex-none text-mute" aria-hidden />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(hits.length - 1, a + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === 'Enter' && hits[active]) choose(hits[active]);
            else if (e.key === 'Escape') setOpen(false);
          }}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && hits[active] ? `${listId}-${active}` : undefined}
          aria-label="Search place or storm name"
          placeholder="Search place or storm name"
          autoComplete="off"
          spellCheck={false}
          className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-ink placeholder:text-mute focus:!shadow-none focus:!outline-none"
        />
        {q && (
          <button className="btn h-7 w-7 rounded-full text-mute" aria-label="Clear search" onClick={() => setQ('')}>
            <X size={15} aria-hidden />
          </button>
        )}
      </div>
      <AnimatePresence>
        {showList && (
          <motion.ul
            id={listId}
            role="listbox"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
            className="glass thin-scroll absolute left-0 right-0 top-full z-50 mt-2 max-h-72 overflow-y-auto p-1.5"
          >
            {hits.length === 0 && <li className="px-3 py-2 text-[13px] text-mute">No matches</li>}
            {hits.map((h, i) => (
              <li
                key={h.key}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(h)}
                className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 ${i === active ? 'bg-white/10' : ''}`}
              >
                {h.kind === 'storm' ? (
                  <span className="h-2.5 w-2.5 flex-none rounded-full" style={{ background: h.color }} />
                ) : (
                  <MapPin size={15} className="flex-none text-mute" aria-hidden />
                )}
                <span className="min-w-0">
                  <span className="block truncate text-[13px] text-ink">{h.label}</span>
                  <span className="block truncate text-[11px] text-mute">{h.sub}</span>
                </span>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
