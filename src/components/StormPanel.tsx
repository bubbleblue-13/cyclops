import { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Crosshair, Share2 } from 'lucide-react';
import { useStore } from '../store';
import type { BasinFilter, Storm } from '../types';
import { categoryOf, scaleOf } from '../lib/colors';
import { compass, D2R } from '../lib/geo';
import { BASIN_NAME, fixAt, gustOf, movement, nowFix, presLabel, stormHour, typeLabel } from '../lib/storms';
import { fmtAgo, fmtLat, fmtLon, fmtWind, fromKt, UNIT_LABEL } from '../lib/units';
import { CalmSea } from './Icons';

const CHIPS: { id: BasinFilter; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'AL', label: 'Atlantic' },
  { id: 'EP', label: 'E. Pacific' },
  { id: 'WP', label: 'W. Pacific' },
  { id: 'IO', label: 'Indian' },
  { id: 'SH', label: 'S. Hemisphere' },
];

function Sparkline({ values, color }: { values: number[]; color: string }) {
  const W = 54;
  const H = 22;
  if (values.length < 2) return <svg width={W} height={H} aria-hidden="true"><line x1="2" x2={W - 2} y1={H / 2} y2={H / 2} stroke="#9AA7B4" strokeOpacity=".4" strokeDasharray="2 3" /></svg>;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = Math.max(1, hi - lo);
  const pts = values.map((v, i) => [2 + (i / (values.length - 1)) * (W - 4), H - 3 - ((v - lo) / span) * (H - 6)]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
  const last = pts[pts.length - 1];
  return (
    <svg width={W} height={H} aria-hidden="true">
      <path d={`${d}L${last[0]} ${H}L${pts[0][0]} ${H}Z`} fill={color} opacity=".14" />
      <path d={d} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r="2.2" fill={color} />
    </svg>
  );
}

function StormRow({ storm }: { storm: Storm }) {
  const units = useStore((s) => s.units);
  const selected = useStore((s) => s.selectedId === storm.id);
  const select = useStore((s) => s.select);
  const f = nowFix(storm);
  const cat = categoryOf(f.wind, storm.basin);
  const secondary = units === 'kt' ? 'kmh' : 'kt';
  return (
    <div className={`rounded-xl border ${selected ? 'border-black/15 bg-black/[0.06]' : 'border-transparent'}`}>
      <button
        onClick={() => select(selected ? null : storm.id)}
        aria-expanded={selected}
        aria-label={`${storm.name}, ${cat.label}, ${Math.round(f.wind)} knots${f.pEst ? '' : `, ${Math.round(f.pressure)} hectopascals`}`}
        className="btn flex h-16 w-full items-center gap-3 rounded-xl px-3 text-left hover:!translate-y-0 hover:bg-black/5"
      >
        <span className="cat-dot" style={{ ['--c' as string]: cat.color }} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="font-ui truncate text-[14px] text-ink">{storm.name}</span>
            <span className="num text-[11px] text-mute">{storm.basin}</span>
          </span>
          <span className="num block truncate text-[12px] text-mute">
            {fmtWind(f.wind, units)} · {fmtWind(f.wind, secondary)} · {presLabel(f)}
          </span>
        </span>
        <Sparkline values={storm.past.map((p) => p.wind)} color={cat.color} />
      </button>
      <AnimatePresence initial={false}>
        {selected && (
          <motion.div
            key="detail"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            className="overflow-hidden"
          >
            <StormDetail storm={storm} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-black/[0.04] px-2.5 py-2">
      <div className="text-[11px] text-mute">{label}</div>
      <div className="num text-[13px] text-ink">{value}</div>
    </div>
  );
}

function StormDetail({ storm }: { storm: Storm }) {
  const { units, hour, t0, following, toggleFollow, showToast } = useStore();
  const now = nowFix(storm);
  const fx = fixAt(storm, stormHour(storm, hour, t0));
  const cat = categoryOf(fx.wind, storm.basin);
  const mv = movement(storm);
  const spd = Math.round(fromKt(mv.speedKt, units));

  const share = async () => {
    const url = `${location.origin}${location.pathname}#storm=${storm.id}`;
    try {
      if (navigator.share) await navigator.share({ title: storm.name, url });
      else {
        await navigator.clipboard.writeText(url);
        showToast('Link copied');
      }
    } catch {
      /* user dismissed the share sheet */
    }
  };

  const leads = [12, 24, 48, 72];
  const hasFc = storm.forecast.length > 0;
  return (
    <div className="px-3 pb-3 pt-1">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="font-ui rounded-md px-2 py-1 text-[12px] text-white" style={{ background: cat.color }}>
          {cat.label}
        </span>
        <span className="text-[12px] text-mute">{typeLabel(storm.basin, fx.wind)} · {BASIN_NAME[storm.basin]} · {scaleOf(storm.basin).agency} scale</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <Stat label="Max wind" value={fmtWind(fx.wind, units)} />
        <Stat label="Gusts" value={fmtWind(gustOf(fx.wind), units)} />
        <Stat label="Min pressure" value={presLabel(fx)} />
        <Stat label="Movement" value={mv.speedKt > 0.5 ? `${compass(mv.dir)} ${spd} ${UNIT_LABEL[units]}` : 'Stationary'} />
        <div className="col-span-2">
          <Stat label="Position" value={`${fmtLat(fx.lat)}  ${fmtLon(fx.lon)}`} />
        </div>
      </div>
      <div className="mt-1.5 text-[11px] text-mute">
        {hour === 0 ? 'Current conditions' : hour < 0 ? `Observed ${-hour} h ago` : `Forecast +${hour} h`} · {storm.source === 'demo' ? 'demo data' : `issued ${fmtAgo(storm.issued)}`}
      </div>

      <div className="mt-2.5">
        <div className="mb-1 text-[11px] uppercase tracking-wider text-mute">Forecast</div>
                {hasFc ? (
          <>
          <table className="num w-full border-separate border-spacing-y-0.5 text-[12px]">
            <thead className="sr-only">
              <tr><th>Lead</th><th>Wind</th><th>Pressure</th></tr>
            </thead>
            <tbody>
              {leads.map((l) => {
                const f = fixAt(storm, now.h + l);
                const c = categoryOf(f.wind, storm.basin);
                return (
                  <tr key={l} className="bg-black/[0.04]">
                    <td className="rounded-l-lg py-1.5 pl-2.5 text-mute">+{l}h</td>
                    <td className="py-1.5">
                      <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: c.color }} />
                      {fmtWind(f.wind, units)}
                    </td>
                    <td className="py-1.5 text-mute">{c.short}</td>
                    <td className="rounded-r-lg py-1.5 pr-2.5 text-right">{presLabel(f)}</td>
                  </tr>
                );
              })}
            </tbody>
                    </table>
          <p className="mt-1 text-[11px] text-mute">Cone is approximate, not the official agency cone.</p>
          </>
        ) : (
          <p className="rounded-lg bg-black/[0.04] px-2.5 py-2 text-[12px] text-mute">The live feed has no forecast track for this storm.</p>
        )}
      </div>

      <div className="mt-3 flex gap-2">
        <button
          onClick={toggleFollow}
          aria-pressed={following}
          className={`btn h-10 flex-1 gap-1.5 rounded-lg text-[13px] font-ui ${following ? 'btn-accent' : 'border border-black/15 bg-black/5'}`}
        >
          <Crosshair size={16} aria-hidden /> {following ? 'Following' : 'Follow track'}
        </button>
        <button onClick={share} className="btn h-10 flex-1 gap-1.5 rounded-lg border border-black/15 bg-black/5 text-[13px] font-ui">
          <Share2 size={16} aria-hidden /> Share
        </button>
      </div>
    </div>
  );
}

function Skeleton() {
  return (
    <div aria-busy="true" aria-label="Loading storms" className="space-y-1.5 p-1.5">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex h-16 items-center gap-3 px-3">
          <span className="skeleton h-2.5 w-2.5 !rounded-full" />
          <span className="flex-1 space-y-2">
            <span className="skeleton block h-3 w-24" />
            <span className="skeleton block h-2.5 w-44" />
          </span>
          <span className="skeleton h-5 w-[54px]" />
        </div>
      ))}
    </div>
  );
}

function Empty({ basin }: { basin: BasinFilter }) {
  const status = useStore((s) => s.status);
  const setForceDemo = useStore((s) => s.setForceDemo);
  return (
    <div className="flex flex-col items-center px-6 pb-5 pt-4 text-center">
      <CalmSea />
      <p className="font-ui mt-3 text-[15px]">No active storms</p>
      <p className="mt-1 text-[12px] text-mute">
        {basin === 'ALL' ? 'The tropics are quiet right now.' : `${BASIN_NAME[basin]} is quiet right now.`} The feed refreshes every 10 minutes.
      </p>
      {status === 'live' && (
        <button className="chip mt-3 !h-8 hover:bg-black/10" onClick={() => setForceDemo(true)}>
          Preview with demo storms
        </button>
      )}
    </div>
  );
}

/** Header + chips + list — shared by the desktop panel and the mobile sheet. */
export function StormPanelBody({ scrollMax }: { scrollMax?: number }) {
  const { storms, status, basin, setBasin, updatedAt } = useStore();
  const list = useMemo(
    () => storms.filter((s) => basin === 'ALL' || s.basin === basin).sort((a, b) => nowFix(b).wind - nowFix(a).wind),
    [storms, basin],
  );
    const sub =
    status === 'live'
      ? `NOAA NHC + GDACS/JTWC · updated ${updatedAt ? fmtAgo(updatedAt) : ''}`
      : status === 'cache'
        ? `Offline · cached ${updatedAt ? fmtAgo(updatedAt) : ''}`
        : status === 'demo'
          ? 'Demo data · 3 sample storms'
          : 'Loading…';
  return (
    <>
      <div className="px-4 pb-2 pt-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[15px]">Tropical Cyclone Tracker</h2>
          <span className="num text-[11px] text-mute">{status === 'loading' ? '' : `${list.length} active`}</span>
        </div>
        <p className="mt-0.5 text-[11px] text-mute">{sub}</p>
        <div role="group" aria-label="Filter by basin" className="thin-scroll -mx-1 mt-2.5 flex gap-1.5 overflow-x-auto px-1 pb-1.5">
          {CHIPS.map((c) => (
            <button key={c.id} className="chip" aria-pressed={basin === c.id} onClick={() => setBasin(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
      </div>
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-1.5 pb-2" style={scrollMax ? { maxHeight: scrollMax } : undefined}>
        {status === 'loading' ? <Skeleton /> : list.length === 0 ? <Empty basin={basin} /> : list.map((s) => <StormRow key={s.id} storm={s} />)}
      </div>
    </>
  );
}

/** Desktop: floating glass panel, left, slides in from its edge. */
export default function StormPanel() {
  return (
    <motion.section
      aria-label="Tropical Cyclone Tracker"
      initial={{ x: -32, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
      className="glass pointer-events-auto flex min-h-0 flex-col overflow-hidden"
      style={{ maxHeight: 'min(70vh, calc(100dvh - var(--stack-h) - 150px))' }}
    >
      <StormPanelBody />
    </motion.section>
  );
}

void D2R;
