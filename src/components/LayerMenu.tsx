import { useRef, type ElementType } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CloudRain, Gauge, Layers, Satellite, Thermometer, Waves, Wind } from 'lucide-react';
import { useStore } from '../store';
import type { LayerId } from '../types';
import { HurricaneIcon } from './Icons';
import { usePopoverDismiss } from './TopBar';

interface Spec {
  id: LayerId;
  label: string;
  Icon: ElementType;
}
export const LAYERS: Spec[] = [
  { id: 'wind', label: 'Wind', Icon: Wind },
  { id: 'radar', label: 'Rain & Radar', Icon: CloudRain },
  { id: 'satellite', label: 'Satellite', Icon: Satellite },
  { id: 'temperature', label: 'Temperature', Icon: Thermometer },
  { id: 'pressure', label: 'Pressure', Icon: Gauge },
  { id: 'waves', label: 'Waves', Icon: Waves },
  { id: 'hurricanes', label: 'Hurricanes', Icon: HurricaneIcon },
];

function LayerButton({ spec, tooltip }: { spec: Spec; tooltip: boolean }) {
  const active = useStore((s) => s.layer === spec.id);
  const setLayer = useStore((s) => s.setLayer);
  const { Icon } = spec;
  return (
    <button
      onClick={() => setLayer(spec.id)}
      aria-label={spec.label}
      aria-pressed={active}
      className={`btn group relative h-11 w-11 flex-none rounded-xl border ${
        active ? 'border-accent bg-accent text-white' : 'glass !rounded-xl text-ink'
      }`}
    >
      <Icon size={20} aria-hidden />
      {tooltip && (
        <span
          className="glass pointer-events-none absolute right-full top-1/2 mr-2 -translate-y-1/2 translate-x-2 whitespace-nowrap !rounded-lg px-2.5 py-1.5 text-[12px] opacity-0 transition duration-150 ease-out group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
          aria-hidden="true"
        >
          {spec.label}
        </span>
      )}
    </button>
  );
}

/** Desktop: vertical icon stack with sliding tooltips. */
export function LayerStack() {
  return (
    <nav aria-label="Map layers" className="flex flex-col gap-2">
      {LAYERS.map((l) => (
        <LayerButton key={l.id} spec={l} tooltip />
      ))}
    </nav>
  );
}

/** Mobile: one button that opens a grid popover. */
export function LayerPopover() {
  const ref = useRef<HTMLDivElement>(null);
  const open = usePopoverDismiss('layers', ref);
  const setPopover = useStore((s) => s.setPopover);
  const layer = useStore((s) => s.layer);
  const setLayer = useStore((s) => s.setLayer);
  const cur = LAYERS.find((l) => l.id === layer)!;
  return (
    <div ref={ref} className="relative">
      <button
        className="btn glass h-12 w-12 !rounded-xl"
        aria-label={`Map layers, current: ${cur.label}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setPopover(open ? null : 'layers')}
      >
        <Layers size={22} aria-hidden />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Map layers"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            className="glass absolute right-0 top-full z-50 mt-2 grid w-[244px] grid-cols-4 gap-1.5 p-2"
          >
            {LAYERS.map(({ id, label, Icon }) => (
              <button
                key={id}
                aria-pressed={layer === id}
                onClick={() => {
                  setLayer(id);
                  setPopover(null);
                }}
                className={`btn flex h-[62px] flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-[10px] leading-tight ${
                  layer === id ? 'bg-accent text-white' : 'bg-black/5 text-ink'
                }`}
              >
                <Icon size={20} aria-hidden />
                <span className="text-center">{label}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
