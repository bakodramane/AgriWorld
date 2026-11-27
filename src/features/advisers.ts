// Deterministic thematic advisers: every answer is computed from published FAOSTAT values.
// No language model is involved; statements are descriptive and never causal.
import type { TFunction } from 'i18next';
import { loadProfile, loadSeries } from '../services/data';
import type { AppState } from '../stores/appStore';
import type { Catalog, SeriesData } from '../types/catalog';
import { formatCompact, formatPercent, formatSigned, formatSignedPercent } from '../utils/format';
import { areaName } from '../utils/labels';
import { cagr, isRankable, latestIndexWithData, percentChange } from '../utils/stats';

export interface AdviserCtx {
  catalog: Catalog;
  t: TFunction;
  lang: string;
  locale: string;
  state: AppState;
}

export interface Question {
  id: string;
  adviser: 'crop' | 'livestock' | 'food' | 'trade' | 'sustainability' | 'statistics';
  icon: string;
  configure: Partial<AppState> & { lens?: string; item?: string | null };
  answer: (ctx: AdviserCtx) => Promise<string>;
  sources: string[];
}

const countries = (s: SeriesData, i: number, c: Catalog) =>
  Object.entries(s.values).filter(([a, v]) => isRankable(c.areas[a]) && v[i] !== null).map(([a, v]) => ({ area: Number(a), value: v[i] as number }));

const join = (items: string[], ctx: AdviserCtx) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} ${ctx.t('words.and')} ${items.at(-1)}`);
const dirWord = (ch: number, ctx: AdviserCtx) => ctx.t(ch > 0.05 ? 'words.increased' : ch < -0.05 ? 'words.decreased' : 'words.unchanged');

async function topShares(ctx: AdviserCtx, item: string, key: string): Promise<string> {
  const s = await loadSeries(`QCL.${item}.5510@share_of_world`);
  const i = latestIndexWithData(s, 10, ctx.catalog.areas);
  const rows = countries(s, i, ctx.catalog).sort((a, b) => b.value - a.value).slice(0, 5);
  if (!rows.length) return ctx.t('advisers.a.no_data');
  const list = rows.map((r) => `${areaName(ctx.catalog, r.area, ctx.lang)} (${formatPercent(r.value, ctx.locale)})`);
  const total = rows.reduce((a, r) => a + r.value, 0);
  return ctx.t('advisers.a.top_shares', { period: s.periods[i], list: join(list, ctx), total: formatPercent(total, ctx.locale), item: ctx.t(`commodities.${key}`).toLowerCase() });
}

export const QUESTIONS: Question[] = [
  {
    id: 'rice_where', adviser: 'crop', icon: 'rice', sources: ['QCL.27.5510'],
    configure: { moduleId: 'crops', lens: 'crop_share_world', item: '27', periodKey: null, view: 'value', timeMode: 'common' },
    answer: (ctx) => topShares(ctx, '27', 'rice'),
  },
  {
    id: 'maize_yield_growth', adviser: 'crop', icon: 'maize', sources: ['QCL.56.5412', 'QCL.56.5312'],
    configure: { moduleId: 'crops', lens: 'crop_yield', item: '56', periodKey: null, view: 'change', basePeriodKey: '2000', timeMode: 'common' },
    answer: async (ctx) => {
      const [y, a] = await Promise.all([loadSeries('QCL.56.5412'), loadSeries('QCL.56.5312')]);
      const i1 = latestIndexWithData(y, 10, ctx.catalog.areas);
      const i0 = y.periods.indexOf('2000');
      const years = y.period_end[i1] - y.period_end[i0];
      const ai = a.periods.indexOf(y.periods[i1]);
      // Eligibility: at least 100,000 ha harvested in the latest year (avoids extreme growth in tiny producers).
      const rows = countries(y, i1, ctx.catalog).filter((r) => (a.values[String(r.area)]?.[ai] ?? 0) >= 100_000)
        .map((r) => ({ area: r.area, g: cagr(y.values[String(r.area)]?.[i0] ?? null, r.value, years) }))
        .filter((r): r is { area: number; g: number } => r.g !== null).sort((p, q) => q.g - p.g).slice(0, 5);
      if (!rows.length) return ctx.t('advisers.a.no_data');
      const list = rows.map((r) => `${areaName(ctx.catalog, r.area, ctx.lang)} (${formatSigned(r.g, ctx.locale, 1)}${ctx.lang === 'fr' ? '\u00a0' : ''}${ctx.t('units.pct_year')})`);
      const w = y.values['5000'];
      return ctx.t('advisers.a.yield_growth', { from: y.periods[i0], to: y.periods[i1], list: join(list, ctx), w0: formatCompact(w?.[i0] ?? 0, ctx.locale), w1: formatCompact(w?.[i1] ?? 0, ctx.locale) });
    },
  },
  {
    id: 'agri_land_change', adviser: 'sustainability', icon: 'farm', sources: ['RL.6610.5110'],
    configure: { moduleId: 'land', lens: 'agri_land', periodKey: null, view: 'change', basePeriodKey: '1984', timeMode: 'common' },
    answer: async (ctx) => {
      const s = await loadSeries('RL.6610.5110');
      const i1 = latestIndexWithData(s, 10, ctx.catalog.areas);
      const i0 = s.periods.indexOf(String(s.period_end[i1] - 40));
      const w = s.values['5000'];
      if (i0 < 0 || !w || w[i0] === null || w[i1] === null) return ctx.t('advisers.a.no_data');
      const ch = percentChange(w[i0], w[i1]) as number;
      const deltas = countries(s, i1, ctx.catalog).map((r) => ({ area: r.area, d: r.value - (s.values[String(r.area)]?.[i0] ?? NaN) })).filter((r) => Number.isFinite(r.d));
      const up = [...deltas].sort((p, q) => q.d - p.d).slice(0, 3).map((r) => areaName(ctx.catalog, r.area, ctx.lang));
      const down = [...deltas].sort((p, q) => p.d - q.d).slice(0, 3).map((r) => areaName(ctx.catalog, r.area, ctx.lang));
      return ctx.t('advisers.a.land_change', { direction: dirWord(ch, ctx), v0: formatCompact((w[i0] as number) * 1000, ctx.locale), v1: formatCompact((w[i1] as number) * 1000, ctx.locale), from: s.periods[i0], to: s.periods[i1], pct: formatSignedPercent(ch, ctx.locale), up: join(up, ctx), down: join(down, ctx) });
    },
  },
  {
    id: 'cocoa_shares', adviser: 'crop', icon: 'cocoa', sources: ['QCL.661.5510'],
    configure: { moduleId: 'crops', lens: 'crop_share_world', item: '661', periodKey: null, view: 'value', timeMode: 'common' },
    answer: (ctx) => topShares(ctx, '661', 'cocoa'),
  },
  {
    id: 'cattle_where', adviser: 'livestock', icon: 'cattle', sources: ['QCL.866.5111'],
    configure: { moduleId: 'livestock', lens: 'livestock_stocks', item: '866', periodKey: null, view: 'value', timeMode: 'common' },
    answer: async (ctx) => {
      const s = await loadSeries('QCL.866.5111');
      const i = latestIndexWithData(s, 10, ctx.catalog.areas);
      const world = s.values['5000']?.[i];
      if (!world) return ctx.t('advisers.a.no_data');
      const rows = countries(s, i, ctx.catalog).sort((a, b) => b.value - a.value).slice(0, 5);
      const list = rows.map((r) => `${areaName(ctx.catalog, r.area, ctx.lang)} (${formatPercent((r.value / world) * 100, ctx.locale)})`);
      const total = rows.reduce((a, r) => a + r.value, 0) / world * 100;
      return ctx.t('advisers.a.top_shares_stock', { period: s.periods[i], list: join(list, ctx), total: formatPercent(total, ctx.locale), item: ctx.t('commodities.cattle').toLowerCase() });
    },
  },
  {
    id: 'pou_regions', adviser: 'food', icon: 'bowl', sources: ['FS.210041.6121'],
    configure: { moduleId: 'food_security', lens: 'pou', periodKey: null, view: 'value', timeMode: 'common' },
    answer: async (ctx) => {
      const s = await loadSeries('FS.210041.6121');
      const i0 = 0, i1 = s.periods.length - 1;
      const fmt = (a: string, i: number) => {
        const c = s.censored?.[a]?.[String(i)];
        const v = s.values[a]?.[i];
        return c ?? (v === null || v === undefined ? '—' : formatPercent(v, ctx.locale));
      };
      const regions = [5100, 5200, 5300, 5400, 5500].filter((r) => s.values[String(r)]);
      const list = regions.map((r) => `${areaName(ctx.catalog, r, ctx.lang)} ${fmt(String(r), i0)} → ${fmt(String(r), i1)}`);
      return ctx.t('advisers.a.pou_regions', { from: s.periods[i0], to: s.periods[i1], w0: fmt('5000', i0), w1: fmt('5000', i1), list: list.join('; ') });
    },
  },
  {
    id: 'cereal_dependency', adviser: 'trade', icon: 'market', sources: ['FS.21035.6121', 'OA.3010.511'],
    configure: { moduleId: 'trade', lens: 'cereal_import_dependency', periodKey: null, view: 'value', timeMode: 'common' },
    answer: async (ctx) => {
      const [s, pop] = await Promise.all([loadSeries('FS.21035.6121'), loadSeries('OA.3010.511')]);
      const i = latestIndexWithData(s, 10, ctx.catalog.areas);
      // Eligibility: at least 1 million inhabitants in the period's final year (population in thousands).
      const pi = pop.period_end.indexOf(s.period_end[i]) >= 0 ? pop.period_end.indexOf(s.period_end[i]) : pop.periods.length - 1;
      const rows = countries(s, i, ctx.catalog).filter((r) => (pop.values[String(r.area)]?.[pi] ?? 0) >= 1000)
        .sort((a, b) => b.value - a.value).slice(0, 6);
      const list = rows.map((r) => `${areaName(ctx.catalog, r.area, ctx.lang)} (${formatPercent(r.value, ctx.locale, 0)})`);
      return rows.length ? ctx.t('advisers.a.dependency', { period: s.periods[i], list: join(list, ctx) }) : ctx.t('advisers.a.no_data');
    },
  },
  {
    id: 'emissions_trend', adviser: 'sustainability', icon: 'leaf', sources: ['GT.6518.723113', 'GT.6996.723113'],
    configure: { moduleId: 'climate', lens: 'afs_emissions', periodKey: null, view: 'value', timeMode: 'common' },
    answer: async (ctx) => {
      const [a, f] = await Promise.all([loadSeries('GT.6518.723113'), loadSeries('GT.6996.723113')]);
      const w = a.values['5000'];
      const i1 = latestIndexWithData(a, 10, ctx.catalog.areas);
      const i0 = 0;
      const fw = f.values['5000']?.[f.periods.indexOf(a.periods[i1])];
      if (!w || w[i0] === null || w[i1] === null || fw === null || fw === undefined) return ctx.t('advisers.a.no_data');
      const ch = percentChange(w[i0], w[i1]) as number;
      const gt = (v: number) => `${formatCompact(v / 1e6, ctx.locale)} Gt CO₂eq`;
      return ctx.t('advisers.a.emissions', { direction: dirWord(ch, ctx), v0: gt(w[i0] as number), v1: gt(w[i1] as number), from: a.periods[i0], to: a.periods[i1], pct: formatSignedPercent(ch, ctx.locale), share: formatPercent((fw / (w[i1] as number)) * 100, ctx.locale) });
    },
  },
  {
    id: 'country_profile', adviser: 'statistics', icon: 'globe', sources: [],
    configure: {},
    answer: async (ctx) => {
      const code = ctx.state.selected;
      if (code === null) return ctx.t('advisers.a.profile_none');
      await loadProfile(code);
      return ctx.t('advisers.a.profile', { name: areaName(ctx.catalog, code, ctx.lang) });
    },
  },
  {
    id: 'data_quality', adviser: 'statistics', icon: 'almanac', sources: [],
    configure: {},
    answer: async (ctx) => {
      const lens = ctx.catalog.lenses[ctx.state.lensId];
      const sid = lens.kind === 'single' ? lens.series : lens.series_by_item?.[ctx.state.item ?? lens.default_item ?? ''];
      if (!sid) return ctx.t('advisers.a.no_data');
      const s = await loadSeries(sid);
      const i = ctx.state.periodKey && s.periods.includes(ctx.state.periodKey) ? s.periods.indexOf(ctx.state.periodKey) : latestIndexWithData(s, 10, ctx.catalog.areas);
      const flags = Object.entries(s.flags).filter(([a, f]) => isRankable(ctx.catalog.areas[a]) && f[i] && f[i] !== '-' && (s.values[a][i] !== null || s.censored?.[a]?.[String(i)])).map(([, f]) => f[i]);
      const n = flags.length;
      if (!n) return ctx.t('advisers.a.no_data');
      const pct = (codes: string[]) => formatPercent((flags.filter((f) => codes.includes(f)).length / n) * 100, ctx.locale, 0);
      return ctx.t('advisers.a.quality', { indicator: ctx.t(`lenses.${lens.id}.title`), period: s.periods[i], official: pct(['A']), external: pct(['X']), estimated: pct(['E']), imputed: pct(['I']), n });
    },
  },
];
