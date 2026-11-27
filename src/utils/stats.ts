// Deterministic statistical functions. They mirror pipelines/agriworld_pipeline/transformation/derive.py
// and are covered by tests/unit/stats.test.ts. No function here imputes or interpolates values.
import type { Area, Observation, SeriesData, Value } from '../types/catalog';

export const RANKABLE_KINDS = new Set(['country']);

/** Percentage change between two comparable observations. Undefined for non-positive bases. */
export function percentChange(prev: Value, curr: Value): Value {
  if (prev === null || curr === null || prev <= 0) return null;
  return (curr / prev - 1) * 100;
}

/** Compound annual growth rate (%) over `years` years. */
export function cagr(start: Value, end: Value, years: number): Value {
  if (start === null || end === null || years <= 0 || start <= 0 || end <= 0) return null;
  return ((end / start) ** (1 / years) - 1) * 100;
}

/** Standard competition ranking (1224), descending by default. */
export function competitionRanks<T>(items: T[], value: (t: T) => number, descending = true): Map<T, number> {
  const sorted = [...items].sort((a, b) => (descending ? value(b) - value(a) : value(a) - value(b)));
  const out = new Map<T, number>();
  let prev: number | undefined;
  let prevRank = 0;
  sorted.forEach((item, i) => {
    const v = value(item);
    const rank = v === prev ? prevRank : i + 1;
    out.set(item, rank);
    prev = v;
    prevRank = rank;
  });
  return out;
}

export function observation(series: SeriesData, area: number, index: number): Observation | null {
  const vals = series.values[String(area)];
  if (!vals || index < 0 || index >= vals.length) return null;
  const flag = series.flags[String(area)]?.[index] ?? '-';
  if (flag === '-' && vals[index] === null) return null; // no record at all
  const censored = series.censored?.[String(area)]?.[String(index)] ?? null;
  const label = series.period_labels?.[String(area)]?.[String(index)] ?? series.periods[index];
  return {
    area,
    value: vals[index],
    flag: flag === '-' ? null : flag,
    censored,
    period: series.periods[index],
    periodLabel: label,
    note: series.notes?.[String(area)]?.[String(index)],
  };
}

/** All observations for one reference period (common-year comparison). */
export function observationsAt(series: SeriesData, index: number): Observation[] {
  return Object.keys(series.values)
    .map((a) => observation(series, Number(a), index))
    .filter((o): o is Observation => o !== null);
}

/**
 * Latest-available observation for each area at or before `maxIndex`. The actual period is kept
 * on each observation so the interface can flag differing reference years.
 */
export function latestObservations(series: SeriesData, maxIndex = series.periods.length - 1): Observation[] {
  const out: Observation[] = [];
  for (const a of Object.keys(series.values)) {
    for (let i = Math.min(maxIndex, series.periods.length - 1); i >= 0; i--) {
      const o = observation(series, Number(a), i);
      if (o && (o.value !== null || o.censored)) {
        out.push(o);
        break;
      }
    }
  }
  return out;
}

export function latestIndexWithData(series: SeriesData, minCountries = 1, areas?: Record<string, Area>): number {
  for (let i = series.periods.length - 1; i >= 0; i--) {
    let n = 0;
    for (const [a, v] of Object.entries(series.values)) {
      if (v[i] !== null && (!areas || areas[a]?.kind === 'country')) n++;
      if (n >= minCountries) return i;
    }
  }
  return series.periods.length - 1;
}

export function isRankable(area: Area | undefined): boolean {
  return !!area && RANKABLE_KINDS.has(area.kind);
}

export interface RankedRow extends Observation {
  rank: number;
}

/** Rank numeric observations of individual countries. Censored and missing values are not ranked. */
export function rankObservations(obs: Observation[], areas: Record<string, Area>, descending = true): RankedRow[] {
  const eligible = obs.filter((o) => o.value !== null && isRankable(areas[String(o.area)]));
  const ranks = competitionRanks(eligible, (o) => o.value as number, descending);
  return eligible.map((o) => ({ ...o, rank: ranks.get(o) as number })).sort((a, b) => a.rank - b.rank);
}

/** Round a break value to two significant digits, preserving order. */
export function niceRound(v: number): number {
  if (v === 0 || !Number.isFinite(v)) return v;
  const mag = 10 ** (Math.floor(Math.log10(Math.abs(v))) - 1);
  return Math.round(v / mag) * mag;
}

/** Quantile class breaks (k classes → k−1 thresholds), de-duplicated and rounded. */
export function quantileBreaks(values: number[], k = 7): number[] {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (v.length < 2) return [];
  const breaks: number[] = [];
  for (let i = 1; i < k; i++) {
    const q = v[Math.min(v.length - 1, Math.floor((i / k) * v.length))];
    const r = niceRound(q);
    // A break at or below the minimum would create an empty first class (e.g. 'below 0').
    if (r > v[0] && (!breaks.length || r > breaks[breaks.length - 1])) breaks.push(r);
  }
  return breaks;
}

/** Symmetric breaks for diverging data around zero (3 classes per side). */
export function divergingBreaks(values: number[]): number[] {
  const abs = values.filter(Number.isFinite).map(Math.abs).sort((a, b) => a - b);
  if (!abs.length) return [];
  const q = (p: number) => niceRound(abs[Math.min(abs.length - 1, Math.floor(p * abs.length))]);
  const pos = [q(0.33), q(0.66)].filter((x, i, arr) => x > 0 && (i === 0 || x > arr[i - 1]));
  return [...pos.map((x) => -x).reverse(), 0, ...pos];
}

export function classify(value: number, breaks: number[]): number {
  let i = 0;
  while (i < breaks.length && value >= breaks[i]) i++;
  return i;
}

/** Share of the top `n` rows in a total (production concentration). */
export function topShare(rows: { value: Value }[], total: number, n: number): number | null {
  if (!total || total <= 0) return null;
  const s = rows.slice(0, n).reduce((acc, r) => acc + (r.value ?? 0), 0);
  return (s / total) * 100;
}

/** Index a series to 100 at the first period where all compared series have data. */
export function indexToBase(seriesList: Value[][]): { baseIndex: number; indexed: Value[][] } | null {
  const n = Math.min(...seriesList.map((s) => s.length));
  for (let i = 0; i < n; i++) {
    if (seriesList.every((s) => s[i] !== null && (s[i] as number) > 0)) {
      return { baseIndex: i, indexed: seriesList.map((s) => s.map((v) => (v === null ? null : (v / (s[i] as number)) * 100))) };
    }
  }
  return null;
}

/** Whether latest-available observations come from more than one reference period. */
export function mixedPeriods(obs: Observation[]): { mixed: boolean; periods: string[] } {
  const periods = [...new Set(obs.map((o) => o.period))].sort();
  return { mixed: periods.length > 1, periods };
}
