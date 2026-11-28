// Curated stories. Narrative templates live in the locale files; every number (and every direction
// word) is computed here from the published series at run time, so text always matches the data.
import { loadSeries } from '../services/data';
import type { AppState } from '../stores/appStore';
import type { SeriesData } from '../types/catalog';
import { formatCompact, formatPercent, formatSignedPercent } from '../utils/format';
import { areaName } from '../utils/labels';
import { isRankable, percentChange } from '../utils/stats';
import type { AdviserCtx } from './advisers';

export interface StoryStep {
  text: string; // locale key
  configure: Partial<AppState> & { lens: string; item?: string | null };
}

export interface Story {
  id: 'maize' | 'coffee_cocoa' | 'hunger' | 'land_forest';
  icon: string;
  steps: StoryStep[];
  vars: (ctx: AdviserCtx) => Promise<Record<string, string>>;
}

const v = (s: SeriesData, area: number, period: string) => {
  const i = s.periods.indexOf(period);
  return i >= 0 ? s.values[String(area)]?.[i] ?? null : null;
};
const topAt = (s: SeriesData, period: string, ctx: AdviserCtx, n = 5) => {
  const i = s.periods.indexOf(period);
  return Object.entries(s.values).filter(([a, x]) => isRankable(ctx.catalog.areas[a]) && x[i] !== null)
    .map(([a, x]) => ({ area: Number(a), value: x[i] as number })).sort((p, q) => q.value - p.value).slice(0, n);
};
const name = (ctx: AdviserCtx, a: number) => areaName(ctx.catalog, a, ctx.lang);
const pct = (ctx: AdviserCtx, x: number | null) => (x === null ? '—' : formatPercent(x, ctx.locale));
const tonnes = (ctx: AdviserCtx, x: number | null) => (x === null ? '—' : `${formatCompact(x, ctx.locale)} t`);
const last = (s: SeriesData) => s.periods[s.periods.length - 1];
const ratio = (a: number | null, b: number | null, ctx: AdviserCtx) => (a && b ? new Intl.NumberFormat(ctx.locale, { maximumFractionDigits: 2 }).format(a / b) : '—');
const listOf = (ctx: AdviserCtx, rows: { area: number; value: number }[], f: (x: number) => string) =>
  rows.map((r) => `${name(ctx, r.area)} (${f(r.value)})`).join(', ');

export const STORIES: Story[] = [
  {
    id: 'maize', icon: 'maize',
    steps: [
      { text: 'stories.maize.s1', configure: { moduleId: 'crops', lens: 'crop_production', item: '56', periodKey: '1961', view: 'value', timeMode: 'common' } },
      { text: 'stories.maize.s2', configure: { moduleId: 'crops', lens: 'crop_production', item: '56', periodKey: null, view: 'value', timeMode: 'common' } },
      { text: 'stories.maize.s3', configure: { moduleId: 'crops', lens: 'crop_yield', item: '56', periodKey: null, view: 'value', timeMode: 'common' } },
      { text: 'stories.maize.s4', configure: { moduleId: 'crops', lens: 'crop_share_world', item: '56', periodKey: null, view: 'value', timeMode: 'common' } },
    ],
    vars: async (ctx) => {
      const [p, sh, y, a] = await Promise.all(['QCL.56.5510', 'QCL.56.5510@share_of_world', 'QCL.56.5412', 'QCL.56.5312'].map(loadSeries));
      const y0 = p.periods[0], y1 = last(p);
      const top0 = topAt(sh, y0, ctx, 1)[0];
      const top1 = topAt(sh, y1, ctx, 5);
      const p0 = v(p, 5000, y0), p1 = v(p, 5000, y1);
      return {
        y0, y1, p0: tonnes(ctx, p0), p1: tonnes(ctx, p1), c0: top0 ? name(ctx, top0.area) : '—', s0: pct(ctx, top0?.value ?? null),
        ratio: ratio(p1, p0, ctx),
        top: listOf(ctx, top1.slice(0, 3), (x) => formatPercent(x, ctx.locale)),
        w0: formatCompact(v(y, 5000, y0) ?? 0, ctx.locale), w1: formatCompact(v(y, 5000, y1) ?? 0, ctx.locale),
        a0: formatCompact(v(a, 5000, y0) ?? 0, ctx.locale), a1: formatCompact(v(a, 5000, y1) ?? 0, ctx.locale),
        yr: ratio(v(y, 5000, y1), v(y, 5000, y0), ctx), ar: ratio(v(a, 5000, y1), v(a, 5000, y0), ctx),
        conc: pct(ctx, top1.reduce((s, r) => s + r.value, 0)),
      };
    },
  },
  {
    id: 'coffee_cocoa', icon: 'coffee',
    steps: [
      { text: 'stories.coffee_cocoa.s1', configure: { moduleId: 'crops', lens: 'crop_share_world', item: '656', periodKey: null, view: 'value', timeMode: 'common' } },
      { text: 'stories.coffee_cocoa.s2', configure: { moduleId: 'crops', lens: 'crop_share_world', item: '656', periodKey: '1961', view: 'value', timeMode: 'common' } },
      { text: 'stories.coffee_cocoa.s3', configure: { moduleId: 'crops', lens: 'crop_share_world', item: '661', periodKey: null, view: 'value', timeMode: 'common' } },
      { text: 'stories.coffee_cocoa.s4', configure: { moduleId: 'crops', lens: 'crop_share_world', item: '661', periodKey: '1961', view: 'value', timeMode: 'common' } },
    ],
    vars: async (ctx) => {
      const [c, k] = await Promise.all(['QCL.656.5510@share_of_world', 'QCL.661.5510@share_of_world'].map(loadSeries));
      const y0 = c.periods[0], y1 = last(c);
      const c1 = topAt(c, y1, ctx, 2), c0 = topAt(c, y0, ctx, 1), k1 = topAt(k, last(k), ctx, 5), k0 = topAt(k, k.periods[0], ctx, 1);
      return {
        y0, y1, c1: name(ctx, c1[0].area), s1: pct(ctx, c1[0].value), c2: name(ctx, c1[1].area), s2: pct(ctx, c1[1].value),
        c0: name(ctx, c0[0].area), s0: pct(ctx, c0[0].value), k1: name(ctx, k1[0].area), t1: pct(ctx, k1[0].value),
        k0: name(ctx, k0[0].area), t0: pct(ctx, k0[0].value), conc: pct(ctx, k1.reduce((s, r) => s + r.value, 0)),
      };
    },
  },
  {
    id: 'hunger', icon: 'bowl',
    steps: [
      { text: 'stories.hunger.s1', configure: { moduleId: 'food_security', lens: 'pou', periodKey: '2000-2002', view: 'value', timeMode: 'common' } },
      { text: 'stories.hunger.s2', configure: { moduleId: 'food_security', lens: 'pou', periodKey: null, view: 'value', timeMode: 'common' } },
      { text: 'stories.hunger.s3', configure: { moduleId: 'food_security', lens: 'undernourished_number', periodKey: null, view: 'value', timeMode: 'common' } },
      { text: 'stories.hunger.s4', configure: { moduleId: 'food_security', lens: 'fies_mod_sev', periodKey: null, view: 'value', timeMode: 'common' } },
    ],
    vars: async (ctx) => {
      const [pou, n, fies] = await Promise.all(['FS.210041.6121', 'FS.210011.6132', 'FS.210091.6121'].map(loadSeries));
      const p0 = pou.periods[0], p1 = last(pou);
      const w = pou.values['5000'] ?? [];
      let minI = 0;
      w.forEach((x, i) => { if (x !== null && (w[minI] === null || x < (w[minI] as number))) minI = i; });
      const num = (s: SeriesData, a: number, p: string) => { const x = v(s, a, p); return x === null ? '—' : formatCompact(x, ctx.locale); };
      return {
        p0, p1, w0: pct(ctx, v(pou, 5000, p0)), w1: pct(ctx, v(pou, 5000, p1)), n0: num(n, 5000, p0), n1: num(n, 5000, p1),
        minv: pct(ctx, w[minI] ?? null), minp: pou.periods[minI],
        af0: pct(ctx, v(pou, 5100, p0)), af1: pct(ctx, v(pou, 5100, p1)), afn0: num(n, 5100, p0), afn1: num(n, 5100, p1),
        fies: pct(ctx, v(fies, 5000, p1) ?? v(fies, 5000, last(fies))),
      };
    },
  },
  {
    id: 'land_forest', icon: 'forest',
    steps: [
      { text: 'stories.land_forest.s1', configure: { moduleId: 'land', lens: 'forest_share', periodKey: '1990', view: 'value', timeMode: 'common' } },
      { text: 'stories.land_forest.s2', configure: { moduleId: 'land', lens: 'forest_land', periodKey: null, view: 'change', basePeriodKey: '1990', timeMode: 'common' } },
      { text: 'stories.land_forest.s3', configure: { moduleId: 'land', lens: 'agri_land_share', periodKey: null, view: 'value', timeMode: 'common' } },
    ],
    vars: async (ctx) => {
      const [f, a, as] = await Promise.all(['RL.6646.5110', 'RL.6610.5110', 'RL.6610.7209'].map(loadSeries));
      const y0 = f.periods[0], y1 = last(f);
      const f0 = v(f, 5000, y0), f1 = v(f, 5000, y1);
      const regions = [5100, 5200, 5300, 5400, 5500].map((r) => ({ r, d: (v(f, r, y1) ?? NaN) - (v(f, r, y0) ?? NaN) })).filter((x) => Number.isFinite(x.d));
      regions.sort((p, q) => p.d - q.d);
      const down = regions.find((x) => x.d < 0);
      const up = [...regions].reverse().find((x) => x.d > 0);
      const ay = last(a);
      return {
        y0, y1, f0: formatCompact((f0 ?? 0) * 1000, ctx.locale), f1: formatCompact((f1 ?? 0) * 1000, ctx.locale),
        fpct: formatSignedPercent(percentChange(f0, f1) ?? 0, ctx.locale),
        fdown: down ? name(ctx, down.r) : ctx.t('stories.none'), fup: up ? name(ctx, up.r) : ctx.t('stories.none'),
        a1: formatCompact((v(a, 5000, ay) ?? 0) * 1000, ctx.locale), ay, ashare: pct(ctx, v(as, 5000, ay)),
      };
    },
  },
];
