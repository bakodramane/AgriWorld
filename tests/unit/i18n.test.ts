import { describe, expect, it } from 'vitest';
import en from '../../src/locales/en.json';
import fr from '../../src/locales/fr.json';
import { queryToState, stateToQuery } from '../../src/utils/url';
import type { AppState } from '../../src/stores/appStore';
import type { Catalog } from '../../src/types/catalog';

// Paths are arrays because some keys (series identifiers) contain dots.
function paths(o: unknown, prefix: string[] = []): string[][] {
  if (typeof o !== 'object' || o === null) return [prefix];
  return Object.entries(o).flatMap(([k, v]) => paths(v, [...prefix, k]));
}
const keys = (o: unknown) => paths(o).map((p) => p.join('\u0000'));
const get = (o: unknown, k: string) => k.split('\u0000').reduce<unknown>((a, p) => (a as Record<string, unknown>)?.[p], o) as string | undefined;

describe('locales', () => {
  it('French has every English key (no fallback to raw keys)', () => {
    const missing = keys(en).filter((k) => !keys(fr).includes(k));
    expect(missing).toEqual([]);
  });
  it('interpolation placeholders match between languages', () => {
    for (const k of keys(en)) {
      const ph = (s: string | undefined) => ((s ?? '').match(/{{\w+}}/g) ?? []).sort().join(',');
      expect(ph(get(fr, k)), k).toBe(ph(get(en, k)));
    }
  });
});

describe('shareable URL state', () => {
  const catalog = {
    modules: [{ id: 'crops' }], lenses: { crop_yield: {} }, areas: { '233': {}, '100': {} },
  } as unknown as Catalog;
  it('round-trips view state', () => {
    const state = { moduleId: 'crops', lensId: 'crop_yield', item: '79', periodKey: '2010', timeMode: 'latest', view: 'value', basePeriodKey: null,
      selected: 233, compare: [233, 100], panel: 'profile', story: null, globe: false, lang: 'fr' } as unknown as AppState;
    const parsed = queryToState(stateToQuery(state), catalog);
    expect(parsed).toMatchObject({ moduleId: 'crops', lensId: 'crop_yield', item: '79', periodKey: '2010', timeMode: 'latest', selected: 233, compare: [233, 100], lang: 'fr' });
  });
  it('ignores malicious or unknown values', () => {
    const parsed = queryToState('?m=<script>&l=unknown&a=99999&c=1,2,javascript:alert(1)&lang=xx&p=%3Cimg%3E', catalog);
    expect(parsed).toEqual({});
  });
});
