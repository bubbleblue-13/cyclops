import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store';
import { LEGENDS } from '../lib/colors';
import { fromKt, UNIT_LABEL } from '../lib/units';
import { isScalarLive, subscribeScalarStatus } from '../lib/scalarSource';

/** Compact colour legend: unit label, gradient bar, value ticks. */
export default function Legend() {
  const layer = useStore((s) => s.layer);
  const units = useStore((s) => s.units);
  const windLive = useStore((s) => s.windLive);
  const def = LEGENDS[layer];
    const [scalarLive, setScalarLive] = useState(isScalarLive());
  useEffect(() => {
    setScalarLive(isScalarLive());
    return subscribeScalarStatus(() => setScalarLive(isScalarLive()));
  }, []);

  const gradient = useMemo(() => {
    if (!def) return '';
    const stops = Array.from({ length: 17 }, (_, i) => `${def.scale(def.lo + ((def.hi - def.lo) * i) / 16)} ${(i / 16) * 100}%`);
    return `linear-gradient(90deg, ${stops.join(',')})`;
  }, [def]);

  if (!def) return null;
  const unit = def.kind === 'wind' ? UNIT_LABEL[units] : def.unit;
  const show = (v: number) => (def.kind === 'wind' ? Math.round(fromKt(v, units)) : v);
  const last = def.ticks.length - 1;
    const source =
    def.kind === 'wind'
      ? windLive
        ? 'GFS'
        : 'demo field'
      : def.kind === 'radar'
        ? 'RainViewer'
        : scalarLive
          ? def.kind === 'wave'
            ? 'GFS-Wave'
            : 'GFS'
          : 'demo field';

  return (
    <div className="glass pointer-events-auto w-[min(300px,100%)] px-3 pb-1 pt-1.5 md:pb-1.5 md:pt-2" role="img" aria-label={`${def.title} legend, ${unit}`}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[11px] max-md:mb-1 max-md:justify-end">
        <span className="hidden text-ink md:inline">{def.title}</span>
        <span className="num text-mute">
          {unit}
          <span className="ml-2 hidden opacity-70 md:inline">{source}</span>
        </span>
      </div>
      <div className="h-2 rounded-full" style={{ background: gradient }} />
      <div className="num relative mt-1 h-4 text-[10px] text-mute" aria-hidden="true">
        {def.ticks.map((t, i) => (
          <span
            key={t}
            className="absolute top-0"
            style={{ left: `${((t - def.lo) / (def.hi - def.lo)) * 100}%`, transform: `translateX(${i === 0 ? '0' : i === last ? '-100%' : '-50%'})` }}
          >
            {show(t)}
            {i === last && def.kind === 'wind' ? '+' : ''}
          </span>
        ))}
      </div>
    </div>
  );
}
