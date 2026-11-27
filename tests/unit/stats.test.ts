import { describe, expect, it } from 'vitest';
import type { Area, SeriesData } from '../../src/types/catalog';
import {
  cagr, classify, competitionRanks, divergingBreaks, indexToBase, latestObservations, mixedPeriods, niceRound,
  observation, observationsAt, percentChange, quantileBreaks, rankObservations, topShare,
} from '../../src/utils/stats';

const series: SeriesData = {
  id: 'T.1.1', unit: 't', periods: ['2000', '2001', '2002'], period_start: [2000, 2001, 2002], period_end: [2000, 2001, 2002],
  values: { '1': [10, 20, null], '2': [5, null, null], '3': [null, null, 0], '5000': [100, 120, 130], '351': [50, 60, 70] },
  flags: { '1': 'AE-', '2': 'AM-', '3': '--E', '5000': 'AAA', '351': 'AAA' },
  censored: { '2': { '2': '<2.5' } },
};
const areas: Record<string, Area> = {
  '1': { code: 1, name_en: 'A', kind: 'country' }, '2': { code: 2, name_en: 'B', kind: 'country' }, '3': { code: 3, name_en: 'C', kind: 'country' },
  '5000': { code: 5000, name_en: 'World', kind: 'region' }, '351': { code: 351, name_en: 'China', kind: 'composite' },
};

describe('growth', () => {
  it('percent change and CAGR mirror the Python implementation', () => {
    expect(percentChange(100, 110)).toBeCloseTo(10);
    expect(percentChange(0, 5)).toBeNull();
    expect(percentChange(null, 5)).toBeNull();
    expect(cagr(100, 200, 10)).toBeCloseTo(7.177346, 5);
    expect(cagr(0, 10, 5)).toBeNull();
    expect(cagr(10, 20, 0)).toBeNull();
  });
});

describe('observations', () => {
  it('distinguishes missing records, flagged missing values, censored values and true zeros', () => {
    expect(observation(series, 1, 2)).toBeNull(); // no record
    expect(observation(series, 2, 1)).toMatchObject({ value: null, flag: 'M' }); // cannot exist
    expect(observation(series, 3, 2)).toMatchObject({ value: 0, flag: 'E' }); // true zero kept
    expect(observation(series, 2, 2)).toBeNull(); // censored text without a flag record: absent flag
  });
  it('latest available keeps actual periods and flags mixed years', () => {
    const latest = latestObservations(series);
    const a1 = latest.find((o) => o.area === 1);
    expect(a1?.period).toBe('2001');
    expect(mixedPeriods(latest.filter((o) => areas[String(o.area)].kind === 'country')).mixed).toBe(true);
  });
  it('common-year observations never borrow other years', () => {
    expect(observationsAt(series, 2).map((o) => o.area).sort()).toEqual([3, 351, 5000]);
  });
});

describe('ranking', () => {
  it('uses competition ranking with ties', () => {
    const r = competitionRanks(['a', 'b', 'c', 'd'], (x) => ({ a: 10, b: 30, c: 30, d: 5 })[x] as number);
    expect([r.get('b'), r.get('c'), r.get('a'), r.get('d')]).toEqual([1, 1, 3, 4]);
  });
  it('excludes aggregates, composites and missing values', () => {
    const ranked = rankObservations(observationsAt(series, 0), areas);
    expect(ranked.map((r) => r.area)).toEqual([1, 2]);
  });
});

describe('classification', () => {
  it('quantile breaks never start at or below the minimum', () => {
    const b = quantileBreaks([0, 0, 0, 1, 5, 10, 50, 100, 1000], 7);
    expect(b[0]).toBeGreaterThan(0);
    expect([...b].sort((x, y) => x - y)).toEqual(b);
  });
  it('diverging breaks are symmetric around zero', () => {
    const b = divergingBreaks([-10, -5, -1, 1, 5, 10, 20]);
    expect(b.includes(0)).toBe(true);
    const zero = b.indexOf(0);
    expect(b.slice(0, zero).map(Math.abs).reverse()).toEqual(b.slice(zero + 1));
  });
  it('classify assigns the right bin', () => {
    expect(classify(5, [1, 10])).toBe(1);
    expect(classify(0.5, [1, 10])).toBe(0);
    expect(classify(10, [1, 10])).toBe(2);
  });
  it('niceRound keeps two significant digits', () => {
    expect(niceRound(12345)).toBe(12000);
    expect(niceRound(0.0456)).toBeCloseTo(0.046);
  });
});

describe('derived helpers', () => {
  it('topShare and indexToBase', () => {
    expect(topShare([{ value: 30 }, { value: 20 }, { value: 10 }], 100, 2)).toBe(50);
    expect(topShare([], 0, 2)).toBeNull();
    const r = indexToBase([[null, 50, 100], [null, 10, 5]]);
    expect(r?.baseIndex).toBe(1);
    expect(r?.indexed[0]).toEqual([null, 100, 200]);
    expect(r?.indexed[1]).toEqual([null, 100, 50]);
  });
});
