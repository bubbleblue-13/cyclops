import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from './store';
import { loadStorms, STORM_REFRESH_MS } from './lib/data';
import { initWind, setWindListener } from './lib/windSource';
import { clock } from './lib/field';
import { prefersReducedMotion, useMedia } from './lib/motion';
import MapView from './components/MapView';
import WindCanvas from './components/WindCanvas';
import ScalarCanvas from './components/ScalarCanvas';
import { AvatarMenu, Logo, SettingsMenu, UnitsToggle } from './components/TopBar';
import SearchPill from './components/SearchPill';
import { LayerPopover, LayerStack } from './components/LayerMenu';
import StormPanel from './components/StormPanel';
import BottomSheet from './components/BottomSheet';
import Legend from './components/Legend';
import Timeline from './components/Timeline';

function useStormData() {
  const forceDemo = useStore((s) => s.forceDemo);
  useEffect(() => {
    let alive = true;
    const run = async () => {
      const r = await loadStorms(forceDemo);
      if (!alive) return;
      const st = useStore.getState();
      useStore.setState({ storms: r.storms, status: r.status, updatedAt: r.updatedAt });
      if (st.selectedId && !r.storms.some((s) => s.id === st.selectedId)) st.select(null);
      const m = location.hash.match(/storm=([\w-]+)/i);
      if (m && !st.selectedId && r.storms.some((s) => s.id === m[1].toUpperCase())) st.select(m[1].toUpperCase());
    };
    if (!useStore.getState().storms.length) useStore.setState({ status: 'loading' });
    void run();
    const id = setInterval(run, STORM_REFRESH_MS); // NHC / JTWC: every 10 minutes
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [forceDemo]);
}

/** Drives the shared atmosphere: eases toward the chosen forecast hour and refreshes wind. */
function useFieldClock() {
  useEffect(() => {
    setWindListener(() => clock.invalidate());
    void initWind();
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const s = useStore.getState();
      clock.set(s.hour, s.model, s.storms, s.t0);
      clock.tick(Math.min(60, now - last), prefersReducedMotion());
      last = now;
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
}

function ProgressLine() {
  const loading = useStore((s) => s.tilesLoading || s.status === 'loading');
  return loading ? <div className="progress-line" role="progressbar" aria-label="Loading map data" aria-busy="true" /> : null;
}

function Toast() {
  const toast = useStore((s) => s.toast);
  return (
    <div className="pointer-events-none absolute inset-x-0 z-[70] flex justify-center" style={{ bottom: 'calc(var(--stack-h) + 20px)' }} role="status" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            className="glass px-4 py-2 text-[13px]"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function BottomStack() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ro = new ResizeObserver(() => {
      const h = ref.current ? ref.current.offsetHeight : 120;
      document.documentElement.style.setProperty('--stack-h', `${h + 12}px`);
      useStore.getState().setStackH(h + 12);
    });
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className="pointer-events-none absolute inset-x-0 bottom-0 z-40 flex flex-col items-end gap-2 px-3"
      style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))', paddingLeft: 'max(12px, env(safe-area-inset-left))', paddingRight: 'max(12px, env(safe-area-inset-right))' }}
    >
      <Legend />
      <Timeline />
    </div>
  );
}

export default function App() {
  useStormData();
  useFieldClock();
  const desktop = useMedia('(min-width: 768px)');

  return (
    <div className="fixed inset-0 overflow-hidden bg-ocean" style={{ height: '100dvh' }}>
      <MapView />
      <WindCanvas />
      <ScalarCanvas />
      <div className="vignette" aria-hidden="true" />
      <ProgressLine />

      {desktop ? (
        <>
          <div
            className="pointer-events-none absolute z-20 flex w-[340px] flex-col gap-3"
            style={{ top: 'max(16px, env(safe-area-inset-top))', left: 'max(16px, env(safe-area-inset-left))' }}
          >
            <Logo />
            <SearchPill />
            <StormPanel />
          </div>
          <div
            className="absolute z-20 flex flex-col items-end gap-3"
            style={{ top: 'max(16px, env(safe-area-inset-top))', right: 'max(16px, env(safe-area-inset-right))' }}
          >
            <div className="flex items-center gap-2">
              <UnitsToggle />
              <SettingsMenu />
              <AvatarMenu />
            </div>
            <LayerStack />
          </div>
        </>
      ) : (
        <>
          <div
            className="pointer-events-none absolute inset-x-0 z-20 flex flex-col gap-2 px-3"
            style={{ top: 'max(12px, env(safe-area-inset-top))', paddingLeft: 'max(12px, env(safe-area-inset-left))', paddingRight: 'max(12px, env(safe-area-inset-right))' }}
          >
            <div className="pointer-events-auto flex items-center justify-between gap-2">
              <Logo />
              <div className="flex items-center gap-1.5">
                <UnitsToggle />
                <SettingsMenu />
                <AvatarMenu />
              </div>
            </div>
            <SearchPill />
            <div className="pointer-events-auto flex justify-end">
              <LayerPopover />
            </div>
          </div>
          <BottomSheet />
        </>
      )}

      <BottomStack />
      <Toast />
    </div>
  );
}
