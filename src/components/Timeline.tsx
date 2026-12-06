import { useEffect, useMemo, useRef } from 'react';
import { Pause, Play } from 'lucide-react';
import { useStore } from '../store';
import { HOUR_MAX, HOUR_MIN } from '../types';
import { fmtDay, fmtStamp } from '../lib/units';
import { useMedia } from '../lib/motion';
import type { Model } from '../types';

const RANGE = HOUR_MAX - HOUR_MIN;
const pct = (h: number) => ((h - HOUR_MIN) / RANGE) * 100;
const MODELS: Model[] = ['GFS', 'ECMWF'];
const STEP_MS = 400;

export default function Timeline() {
  const { hour, setHour, playing, setPlaying, model, setModel, t0 } = useStore();
  const wide = useMedia('(min-width: 768px)');
  const mobile = !wide;
  const track = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  // Playback: advance one forecast hour every 400 ms, then loop back to "now"
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      const st = useStore.getState();
      st.setHour(st.hour >= HOUR_MAX ? 0 : st.hour + 1);
    }, STEP_MS);
    return () => clearInterval(id);
  }, [playing]);

  const ticks = useMemo(() => {
    const out: { h: number; kind: 'day' | 'half' | 'six'; label?: string }[] = [];
    for (let h = HOUR_MIN; h <= HOUR_MAX; h++) {
      const abs = t0 + h * 3_600_000;
      const hod = new Date(abs).getUTCHours();
      if (hod === 0) out.push({ h, kind: 'day', label: fmtDay(abs) });
      else if (hod === 12) out.push({ h, kind: 'half', label: '12Z' });
      else if (hod % 6 === 0) out.push({ h, kind: 'six' });
    }
    return out;
  }, [t0]);

  const setFromX = (clientX: number) => {
    const r = track.current!.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    setHour(HOUR_MIN + x * RANGE);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const big = e.shiftKey ? 6 : 1;
    const map: Record<string, number | undefined> = {
      ArrowRight: big, ArrowUp: big, ArrowLeft: -big, ArrowDown: -big, PageUp: 24, PageDown: -24,
    };
    if (e.key in map && map[e.key] !== undefined) {
      e.preventDefault();
      setPlaying(false);
      setHour(hour + (map[e.key] as number));
    } else if (e.key === 'Home') { e.preventDefault(); setHour(HOUR_MIN); }
    else if (e.key === 'End') { e.preventDefault(); setHour(HOUR_MAX); }
    else if (e.key === ' ') { e.preventDefault(); setPlaying(!playing); }
  };

  const abs = t0 + hour * 3_600_000;
  const label = `${hour === 0 ? 'NOW' : `${hour > 0 ? '+' : '−'}${Math.abs(hour)}h`}`;
  const thumbPct = pct(hour);
  const bubbleShift = thumbPct < 14 ? '0%' : thumbPct > 86 ? '-100%' : '-50%';

  return (
    <div className="glass pointer-events-auto flex w-full items-center gap-3 px-3 py-2.5" role="group" aria-label="Forecast timeline">
      <button
        onClick={() => setPlaying(!playing)}
        aria-label={playing ? 'Pause forecast playback' : 'Play forecast playback'}
        className={`btn btn-accent flex-none rounded-full ${mobile ? 'h-14 w-14' : 'h-11 w-11'}`}
      >
        {playing ? <Pause size={mobile ? 24 : 20} fill="currentColor" aria-hidden /> : <Play size={mobile ? 24 : 20} fill="currentColor" className="ml-0.5" aria-hidden />}
      </button>

      <div className="min-w-0 flex-1">
        {/* current time bubble: follows the thumb on desktop, pinned on mobile (narrow track) */}
        <div className="relative h-5">
          {mobile ? (
            <div className="num flex justify-between whitespace-nowrap text-[11px] text-ink" aria-hidden="true">
              <span>{fmtStamp(abs).replace(/ \w{3} · /, ' · ')}</span>
              <span className="text-mute">{label}</span>
            </div>
          ) : (
            <div
              className="num absolute top-0 whitespace-nowrap text-[11px] text-ink"
              style={{ left: `${thumbPct}%`, transform: `translateX(${bubbleShift})` }}
              aria-hidden="true"
            >
              <span className={hour === 0 ? 'text-white' : ''}>{fmtStamp(abs)}</span>
              <span className="ml-1.5 text-mute">{label}</span>
            </div>
          )}
        </div>

        <div
          ref={track}
          role="slider"
          tabIndex={0}
          aria-label="Forecast hour"
          aria-valuemin={HOUR_MIN}
          aria-valuemax={HOUR_MAX}
          aria-valuenow={hour}
          aria-valuetext={`${hour === 0 ? 'Now' : hour > 0 ? `${hour} hours ahead` : `${-hour} hours ago`}, ${fmtStamp(abs)}`}
          onKeyDown={onKey}
          onPointerDown={(e) => {
            dragging.current = true;
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            setPlaying(false);
            setFromX(e.clientX);
          }}
          onPointerMove={(e) => dragging.current && setFromX(e.clientX)}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
          className={`relative cursor-pointer touch-none ${mobile ? 'h-8' : 'h-6'}`}
        >
          {/* rail */}
          <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/10" />
          <div className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/25" style={{ left: `${pct(0)}%`, width: `${Math.max(0, thumbPct - pct(0))}%` }} />
          {/* ticks */}
          {ticks.map((t) => (
            <span
              key={t.h}
              className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${t.kind === 'day' ? 'h-4 w-px bg-white/45' : t.kind === 'half' ? 'h-2.5 w-px bg-white/30' : 'h-1.5 w-px bg-white/20'}`}
              style={{ left: `${pct(t.h)}%` }}
            />
          ))}
          {/* now marker */}
          <span className="absolute -top-1 bottom-[-4px] w-0.5 -translate-x-1/2 rounded-full bg-[#E5231B]" style={{ left: `${pct(0)}%` }} aria-hidden="true" />
          {/* thumb */}
          <span
            className={`pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent bg-white shadow ${mobile ? 'h-6 w-6' : 'h-4 w-4'}`}
            style={{ left: `${thumbPct}%` }}
            aria-hidden="true"
          />
        </div>

        {/* labels */}
        <div className="relative h-4" aria-hidden="true">
          {ticks.filter((t) => t.label && (t.kind === 'day' || wide)).map((t) => (
            <span
              key={t.h}
              className={`num absolute top-0.5 -translate-x-1/2 whitespace-nowrap text-[10px] ${t.kind === 'day' ? 'text-mute' : 'text-mute/60'}`}
              style={{ left: `${pct(t.h)}%` }}
            >
              {mobile && t.kind === 'day' ? t.label!.slice(0, 2) : t.label}
            </span>
          ))}
        </div>
      </div>

      <div role="radiogroup" aria-label="Forecast model" className="flex flex-none items-center gap-0.5 rounded-full border border-white/10 bg-white/[0.04] p-0.5">
        {MODELS.map((m) => (
          <button
            key={m}
            role="radio"
            aria-checked={model === m}
            onClick={() => setModel(m)}
            className={`btn num rounded-full px-2.5 text-[11px] ${mobile ? 'h-8' : 'h-7'} ${model === m ? 'btn-accent' : 'text-mute'}`}
          >
            {m}
          </button>
        ))}
      </div>
    </div>
  );
}
