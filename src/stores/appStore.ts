import { create } from 'zustand';
import type { Catalog, Lens } from '../types/catalog';

export type PanelId = 'overview' | 'profile' | 'compare' | 'rankings' | 'advisers' | 'stories' | null;
export type Theme = 'system' | 'light' | 'dark';
export type TimeMode = 'common' | 'latest';
export type ViewMode = 'value' | 'change';

export interface AppState {
  catalog: Catalog | null;
  moduleId: string;
  lensId: string;
  item: string | null;
  periodKey: string | null; // null = latest period with data
  timeMode: TimeMode;
  view: ViewMode;
  basePeriodKey: string | null; // comparison year for change view
  selected: number | null;
  hovered: number | null;
  compare: number[];
  panel: PanelId;
  almanac: string | null; // open Almanac page id
  theme: Theme;
  lang: 'en' | 'fr';
  lowBandwidth: boolean;
  atlasTexture: boolean;
  globe: boolean;
  symbols: boolean;
  playing: boolean;
  speed: number; // periods per second
  story: { id: string; step: number } | null;
  sheetOpen: boolean; // mobile bottom sheet
  set: (patch: Partial<AppState>) => void;
  setCatalog: (c: Catalog) => void;
  setModule: (id: string) => void;
  setLens: (id: string, item?: string | null) => void;
  select: (code: number | null) => void;
  toggleCompare: (code: number) => void;
}

export function lensSeriesId(lens: Lens | undefined, item: string | null): string | null {
  if (!lens) return null;
  if (lens.kind === 'single') return lens.series ?? null;
  const key = item && lens.series_by_item?.[item] ? item : lens.default_item ?? Object.keys(lens.series_by_item ?? {})[0];
  return key ? lens.series_by_item?.[key] ?? null : null;
}

const prefersDark = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
export const resolvedTheme = (t: Theme): 'light' | 'dark' => (t === 'system' ? (prefersDark() ? 'dark' : 'light') : t);

function initialPrefs(): Pick<AppState, 'theme' | 'lang' | 'lowBandwidth' | 'atlasTexture'> {
  let stored: Record<string, unknown> = {};
  try {
    stored = JSON.parse(localStorage.getItem('agriworld.prefs') ?? '{}');
  } catch {
    stored = {};
  }
  const navLang = typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('fr') ? 'fr' : 'en';
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return {
    theme: (['system', 'light', 'dark'].includes(stored.theme as string) ? stored.theme : 'system') as Theme,
    lang: (stored.lang === 'fr' || stored.lang === 'en' ? stored.lang : navLang) as 'en' | 'fr',
    lowBandwidth: typeof stored.lowBandwidth === 'boolean' ? stored.lowBandwidth : !!conn?.saveData,
    atlasTexture: typeof stored.atlasTexture === 'boolean' ? stored.atlasTexture : true,
  };
}

export const useApp = create<AppState>((set, get) => ({
  catalog: null,
  moduleId: 'overview',
  lensId: 'crop_production',
  item: null,
  periodKey: null,
  timeMode: 'common',
  view: 'value',
  basePeriodKey: null,
  selected: null,
  hovered: null,
  compare: [],
  panel: 'overview',
  almanac: null,
  ...initialPrefs(),
  globe: false,
  symbols: true,
  playing: false,
  speed: 2,
  story: null,
  sheetOpen: false,
  set: (patch) => set(patch),
  setCatalog: (catalog) => set({ catalog }),
  setModule: (id) => {
    const m = get().catalog?.modules.find((x) => x.id === id);
    if (!m) return;
    const keep = m.lenses.includes(get().lensId);
    set({ moduleId: id, lensId: keep ? get().lensId : m.default_lens, item: keep ? get().item : null, view: 'value', playing: false });
  },
  setLens: (id, item) => {
    const c = get().catalog;
    const lens = c?.lenses[id];
    if (!lens) return;
    const nextItem = item !== undefined ? item : lens.kind === 'commodity' && get().item && lens.series_by_item?.[get().item as string] ? get().item : null;
    set({ lensId: id, item: nextItem, playing: false });
  },
  select: (code) => set({ selected: code, panel: code === null ? 'overview' : 'profile', sheetOpen: code !== null }),
  toggleCompare: (code) => {
    const cur = get().compare;
    if (cur.includes(code)) set({ compare: cur.filter((c) => c !== code) });
    else if (cur.length < 5) set({ compare: [...cur, code] });
  },
}));

// ---- Persist user preferences (per-viewer convenience only) ----
useApp.subscribe((s, prev) => {
  if (s.theme !== prev.theme || s.lang !== prev.lang || s.lowBandwidth !== prev.lowBandwidth || s.atlasTexture !== prev.atlasTexture) {
    try {
      localStorage.setItem('agriworld.prefs', JSON.stringify({ theme: s.theme, lang: s.lang, lowBandwidth: s.lowBandwidth, atlasTexture: s.atlasTexture }));
    } catch {
      /* storage unavailable: preferences are not persisted */
    }
  }
});
