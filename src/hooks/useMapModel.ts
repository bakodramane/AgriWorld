import { useMemo } from 'react';
import { loadSeries } from '../services/data';
import { lensSeriesId, resolvedTheme, useApp } from '../stores/appStore';
import type { Catalog, Lens, Observation, SeriesData, SeriesMeta } from '../types/catalog';
import { divergingSlice, PALETTE, rampSlice } from '../utils/palette';
import {
  classify, divergingBreaks, isRankable, latestIndexWithData, latestObservations, mixedPeriods,
  observationsAt, percentChange, quantileBreaks,
} from '../utils/stats';
import { useAsync } from './useAsync';

export interface LegendClass {
  color: string;
  from: number | null;
  to: number | null;
}

export interface MapModel {
  status: 'loading' | 'ready' | 'error';
  error?: Error;
  retry: () => void;
  lens: Lens;
  seriesId: string;
  meta: SeriesMeta | undefined;
  series?: SeriesData;
  periodIndex: number;
  periodKey: string | null;
  baseIndex: number | null;
  view: 'value' | 'change';
  observations: Map<number, Observation>;
  displayValue: Map<number, number>; // value or % change used for colour and ranking
  colors: Map<number, string>;
  classes: LegendClass[];
  censoredAreas: Set<number>;
  mixed: { mixed: boolean; periods: string[] };
  world: Observation | null;
  countriesWithData: number;
}

/** Map a requested period key onto a series: exact match, else the same end year, else latest with data. */
export function resolvePeriodIndex(series: SeriesData, key: string | null, catalog: Catalog): number {
  if (key) {
    const exact = series.periods.indexOf(key);
    if (exact >= 0) return exact;
    const year = Number(key.slice(-4));
    if (Number.isFinite(year)) {
      const byEnd = series.period_end.indexOf(year);
      if (byEnd >= 0) return byEnd;
    }
  }
  return latestIndexWithData(series, 10, catalog.areas);
}

export function useMapModel(): MapModel {
  const { catalog, lensId, item, periodKey, timeMode, view, basePeriodKey, theme } = useApp();
  const lens = (catalog as Catalog).lenses[lensId];
  const seriesId = lensSeriesId(lens, item) as string;
  const res = useAsync(seriesId, () => loadSeries(seriesId));
  const series = res.data && res.data.id === seriesId ? res.data : res.status === 'ready' ? res.data : res.data;
  const palette = PALETTE[resolvedTheme(theme)];

  return useMemo(() => {
    const cat = catalog as Catalog;
    const meta = cat.series[seriesId];
    const empty: MapModel = {
      status: res.status, error: res.status === 'error' ? res.error : undefined, retry: res.retry, lens, seriesId, meta,
      periodIndex: 0, periodKey: null, baseIndex: null, view, observations: new Map(), displayValue: new Map(), colors: new Map(),
      classes: [], censoredAreas: new Set(), mixed: { mixed: false, periods: [] }, world: null, countriesWithData: 0,
    };
    if (!series) return empty;
    const idx = resolvePeriodIndex(series, periodKey, cat);
    const obsList = timeMode === 'latest' ? latestObservations(series, idx) : observationsAt(series, idx);
    const observations = new Map(obsList.map((o) => [o.area, o]));
    const countries = obsList.filter((o) => isRankable(cat.areas[String(o.area)]));
    const baseIndex = view === 'change' && basePeriodKey ? series.periods.indexOf(basePeriodKey) : -1;

    const displayValue = new Map<number, number>();
    const censoredAreas = new Set<number>();
    for (const o of obsList) {
      if (o.censored) censoredAreas.add(o.area);
      if (baseIndex >= 0 && baseIndex !== idx) {
        const base = series.values[String(o.area)]?.[baseIndex] ?? null;
        const ch = timeMode === 'common' ? percentChange(base, o.value) : null;
        if (ch !== null) displayValue.set(o.area, ch);
      } else if (o.value !== null) {
        displayValue.set(o.area, o.value);
      }
    }
    const isChange = baseIndex >= 0 && baseIndex !== idx;
    const countryVals = countries.map((o) => displayValue.get(o.area)).filter((v): v is number => v !== undefined);
    const diverging = isChange || lens.scale === 'diverging';
    let breaks: number[];
    let ramp: string[];
    if (diverging) {
      breaks = divergingBreaks(countryVals);
      const zero = breaks.indexOf(0);
      const neg = zero >= 0 ? zero : 0;
      const pos = zero >= 0 ? breaks.length - zero : breaks.length;
      ramp = divergingSlice(palette.div, Math.min(3, neg), Math.min(3, pos));
      // classes: below first break ... ; ensure count = breaks.length + 1
      ramp = ramp.slice(0, breaks.length + 1);
    } else {
      breaks = quantileBreaks(countryVals, 7);
      ramp = rampSlice(lens.reverse_good ? palette.seqBad : palette.seq, breaks.length + 1);
    }
    const colors = new Map<number, string>();
    displayValue.forEach((v, area) => colors.set(area, ramp[Math.min(ramp.length - 1, classify(v, breaks))]));
    censoredAreas.forEach((a) => {
      if (!isChange) colors.set(a, palette.censored);
    });
    const classes: LegendClass[] = ramp.map((color, i) => ({ color, from: i === 0 ? null : breaks[i - 1], to: i < breaks.length ? breaks[i] : null }));
    const worldObs = observations.get(5000) ?? null;
    return {
      ...empty, series, periodIndex: idx, periodKey: series.periods[idx], baseIndex: isChange ? baseIndex : null,
      view: isChange ? 'change' : 'value', observations, displayValue, colors, classes, censoredAreas,
      mixed: timeMode === 'latest' ? mixedPeriods(countries) : { mixed: false, periods: [] },
      world: worldObs, countriesWithData: countries.filter((o) => o.value !== null || o.censored).length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog, seriesId, series, periodKey, timeMode, view, basePeriodKey, palette, res.status]);
}
