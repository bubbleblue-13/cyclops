import { useEffect, useState } from 'react';
import { animate, motion, useDragControls, useMotionValue } from 'framer-motion';
import { useStore } from '../store';
import type { SheetSnap } from '../types';
import { StormPanelBody } from './StormPanel';

const PEEK = 118; // visible px in the peek state (handle + title + chips)
const TOP_CLEAR = 172; // keeps the logo, search and layer button visible when fully open
const GAP = 8;

/** Mobile storm panel: draggable bottom sheet with peek / half / full snap points. */
export default function BottomSheet() {
  const snap = useStore((s) => s.sheet);
  const setSheet = useStore((s) => s.setSheet);
  const stackH = useStore((s) => s.stackH);
  const [vh, setVh] = useState(window.innerHeight);
  const controls = useDragControls();
  const y = useMotionValue(0);

  useEffect(() => {
    const f = () => setVh(window.innerHeight);
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);

  const bottom = stackH + GAP;
  const H = Math.max(PEEK + 80, vh - TOP_CLEAR - bottom); // total sheet height
  const visible: Record<SheetSnap, number> = { peek: PEEK, half: Math.min(H, Math.round(vh * 0.46)), full: H };
  const yFor = (s: SheetSnap) => H - visible[s];
  const target = yFor(snap);

  useEffect(() => {
    const c = animate(y, target, { duration: 0.22, ease: [0.2, 0.8, 0.2, 1] });
    return () => c.stop();
  }, [target, y]);

  const settle = (_: unknown, info: { velocity: { y: number } }) => {
    const proj = y.get() + info.velocity.y * 0.18;
    const order: SheetSnap[] = ['full', 'half', 'peek'];
    const next = order.reduce((best, s) => (Math.abs(yFor(s) - proj) < Math.abs(yFor(best) - proj) ? s : best), 'peek' as SheetSnap);
    setSheet(next);
    animate(y, yFor(next), { duration: 0.22, ease: [0.2, 0.8, 0.2, 1] });
  };

  const cycle = () => setSheet(snap === 'peek' ? 'half' : snap === 'half' ? 'full' : 'peek');

  return (
    <motion.section
      aria-label="Hurricane Tracker"
      className="glass pointer-events-auto absolute left-2 right-2 z-30 flex flex-col overflow-hidden !rounded-b-xl !rounded-t-2xl"
      style={{ bottom, height: H, y, touchAction: 'none' }}
      drag="y"
      dragListener={false}
      dragControls={controls}
      dragConstraints={{ top: 0, bottom: H - PEEK }}
      dragElastic={0.04}
      dragMomentum={false}
      onDragEnd={settle}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <div
        className="flex h-7 flex-none cursor-grab items-center justify-center"
        onPointerDown={(e) => controls.start(e)}
        style={{ touchAction: 'none' }}
      >
        <button
          aria-label={`Storm sheet, ${snap}. Activate to expand or collapse.`}
          onClick={cycle}
          className="h-6 w-16 rounded-full"
        >
          <span className="mx-auto block h-1 w-9 rounded-full bg-black/30" />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col" style={{ maxHeight: visible[snap] - 28 }}>
        <StormPanelBody />
      </div>
    </motion.section>
  );
}
