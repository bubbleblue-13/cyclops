import { useEffect, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Settings, UserRound } from 'lucide-react';
import { BRAND } from '../brand';
import { useStore, type Density } from '../store';
import type { Units } from '../types';
import { UNIT_LABEL } from '../lib/units';
import { fmtAgo } from '../lib/units';
import { windSourceLabel } from '../lib/windSource';

export function Logo() {
  return (
    <div className="flex items-center gap-2 select-none" aria-label={BRAND.name}>
      <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="#9D0300" />
        <path d="M16 6a10 10 0 0 1 8 16M16 26a10 10 0 0 1-8-16" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <circle cx="16" cy="16" r="3" fill="#fff" />
      </svg>
      <span className="font-ui text-[20px] leading-none tracking-tight text-white" style={{ textShadow: '0 1px 8px rgba(0,0,0,.6)' }}>
        {BRAND.name}
      </span>
    </div>
  );
}

const UNITS: Units[] = ['kt', 'kmh', 'mph'];
export function UnitsToggle() {
  const units = useStore((s) => s.units);
  const setUnits = useStore((s) => s.setUnits);
  return (
    <div role="radiogroup" aria-label="Wind speed units" className="glass flex h-11 items-center gap-0.5 p-1">
      {UNITS.map((u) => (
        <button
          key={u}
          role="radio"
          aria-checked={units === u}
          onClick={() => setUnits(u)}
          className={`btn num h-9 min-w-[44px] rounded-lg px-2 text-[12px] ${units === u ? 'btn-accent' : 'text-mute'}`}
        >
          {UNIT_LABEL[u]}
        </button>
      ))}
    </div>
  );
}

function usePopoverDismiss(name: 'settings' | 'avatar' | 'layers', ref: React.RefObject<HTMLElement | null>) {
  const open = useStore((s) => s.popover === name);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) useStore.getState().setPopover(null);
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && useStore.getState().setPopover(null);
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('keydown', key);
    };
  }, [open, ref]);
  return open;
}
export { usePopoverDismiss };

function Popover({ open, children, label }: { open: boolean; children: ReactNode; label: string }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-label={label}
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
          className="glass absolute right-0 top-full z-50 mt-2 w-[min(300px,calc(100vw-24px))] p-3 text-[13px]"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-ink">{label}</span>
      {children}
    </div>
  );
}

export function SettingsMenu() {
  const ref = useRef<HTMLDivElement>(null);
  const open = usePopoverDismiss('settings', ref);
  const setPopover = useStore((s) => s.setPopover);
  const { forceDemo, setForceDemo, density, setDensity, status, updatedAt, windLive } = useStore();
  const dens: Density[] = ['auto', 'low', 'high'];
  return (
    <div ref={ref} className="relative">
      <button
        className="btn glass h-11 w-11"
        aria-label="Settings"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setPopover(open ? null : 'settings')}
      >
        <Settings size={19} aria-hidden />
      </button>
      <Popover open={open} label="Settings">
        <h2 className="mb-1 text-[14px]">Settings</h2>
        <Row label="Demo storms">
          <button
            role="switch"
            aria-checked={forceDemo}
            aria-label="Use demo storms"
            onClick={() => setForceDemo(!forceDemo)}
            className={`btn relative h-6 w-11 rounded-full border border-white/10 ${forceDemo ? 'bg-accent' : 'bg-white/10'}`}
          >
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${forceDemo ? 'left-[22px]' : 'left-0.5'}`} />
          </button>
        </Row>
        <Row label="Wind particles">
          <div role="radiogroup" aria-label="Particle density" className="flex gap-1">
            {dens.map((d) => (
              <button key={d} role="radio" aria-checked={density === d} onClick={() => setDensity(d)} className="chip capitalize">
                {d}
              </button>
            ))}
          </div>
        </Row>
        <div className="mt-2 space-y-1 border-t border-white/10 pt-2 text-[12px] text-mute">
          <p>
            Storms:{' '}
            <span className="text-ink">
              {status === 'live' ? 'NOAA NHC (live)' : status === 'cache' ? 'cached copy' : status === 'demo' ? 'demo data' : 'loading…'}
            </span>
            {updatedAt && status !== 'demo' ? ` · ${fmtAgo(updatedAt)}` : ''}
          </p>
          <p>
            Wind: <span className="text-ink">{windLive ? windSourceLabel() : 'synthetic demo field'}</span>
          </p>
          <p>Data: {BRAND.sources}</p>
          <p>
            Map: © OpenStreetMap contributors · OpenFreeMap · Natural Earth. Satellite: NASA GIBS. Radar: RainViewer.
          </p>
          <p className="pt-1 text-[11px] leading-snug">
            For awareness only — not for navigation or life-safety decisions. Always follow official guidance from the NHC, JTWC and your local authorities.
          </p>
        </div>
      </Popover>
    </div>
  );
}

export function AvatarMenu() {
  const ref = useRef<HTMLDivElement>(null);
  const open = usePopoverDismiss('avatar', ref);
  const setPopover = useStore((s) => s.setPopover);
  return (
    <div ref={ref} className="relative">
      <button
        className="btn glass h-11 w-11 !rounded-full"
        aria-label="Account"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setPopover(open ? null : 'avatar')}
      >
        <UserRound size={19} aria-hidden />
      </button>
      <Popover open={open} label="Account">
        <p className="font-ui text-[14px]">Guest</p>
        <p className="mt-1 text-[12px] text-mute">
          Sign-in isn’t connected in this build. Your units and display preferences are saved on this device.
        </p>
      </Popover>
    </div>
  );
}
