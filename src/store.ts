import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BasinFilter, DataStatus, LayerId, Model, SheetSnap, Storm, Units } from './types';
import { HOUR_MAX, HOUR_MIN } from './types';

export type Density = 'auto' | 'low' | 'high';

interface State {
  /* prefs (persisted) */
  units: Units;
  forceDemo: boolean;
  density: Density;
  setUnits: (u: Units) => void;
  setForceDemo: (v: boolean) => void;
  setDensity: (d: Density) => void;

  /* map / layers */
  layer: LayerId;
  setLayer: (l: LayerId) => void;
  mapReady: boolean;
  tilesLoading: boolean;

  /* storms */
  storms: Storm[];
  status: DataStatus;
  updatedAt: number | null;
  selectedId: string | null;
  basin: BasinFilter;
  following: boolean;
  select: (id: string | null) => void;
  setBasin: (b: BasinFilter) => void;
  toggleFollow: () => void;

  /* timeline */
  t0: number;
  hour: number;
  playing: boolean;
  model: Model;
  setHour: (h: number) => void;
  setPlaying: (p: boolean) => void;
  setModel: (m: Model) => void;

  /* wind source */
  windLive: boolean;

  /* chrome */
  stackH: number;
  setStackH: (h: number) => void;
  sheet: SheetSnap;
  setSheet: (s: SheetSnap) => void;
  popover: null | 'settings' | 'avatar' | 'layers';
  setPopover: (p: State['popover']) => void;
  toast: string | null;
  showToast: (t: string) => void;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      units: 'kt',
      forceDemo: false,
      density: 'auto',
      setUnits: (units) => set({ units }),
      setForceDemo: (forceDemo) => set({ forceDemo }),
      setDensity: (density) => set({ density }),

      layer: 'hurricanes',
      setLayer: (layer) => set({ layer, popover: get().popover === 'layers' ? null : get().popover }),
      mapReady: false,
      tilesLoading: true,

      storms: [],
      status: 'loading',
      updatedAt: null,
      selectedId: null,
      basin: 'ALL',
      following: false,
      select: (selectedId) =>
        set((s) => ({
          selectedId,
          following: selectedId ? s.following : false,
          sheet: selectedId && s.sheet === 'peek' ? 'half' : s.sheet,
        })),
      setBasin: (basin) => set({ basin }),
      toggleFollow: () => set((s) => ({ following: !s.following })),

      t0: Math.floor(Date.now() / 3_600_000) * 3_600_000,
      hour: 0,
      playing: false,
      model: 'GFS',
      setHour: (h) => set({ hour: Math.max(HOUR_MIN, Math.min(HOUR_MAX, Math.round(h))) }),
      setPlaying: (playing) => set({ playing }),
      setModel: (model) => set({ model }),

      windLive: false,

      stackH: 120,
      setStackH: (stackH) => set({ stackH }),
      sheet: 'peek',
      setSheet: (sheet) => set({ sheet }),
      popover: null,
      setPopover: (popover) => set({ popover }),
      toast: null,
      showToast: (toast) => {
        set({ toast });
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => set({ toast: null }), 3200);
      },
    }),
    {
      name: 'eyewall-prefs',
      partialize: (s) => ({ units: s.units, forceDemo: s.forceDemo, density: s.density }),
    },
  ),
);
