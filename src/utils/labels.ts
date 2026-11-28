import type { TFunction } from 'i18next';
import type { Catalog, Commodity, Lens, Localised } from '../types/catalog';
import { displayUnit } from './format';

export const localised = (l: Localised | undefined, lang: string) => (l ? (lang === 'fr' && l.fr ? l.fr : l.en) : '');

export function areaName(catalog: Catalog, code: number, lang: string): string {
  const a = catalog.areas[String(code)];
  if (!a) return String(code);
  return lang === 'fr' && a.name_fr ? a.name_fr : a.name_en;
}

export function commodityFor(catalog: Catalog, lens: Lens, item: string | null): Commodity | undefined {
  if (lens.kind !== 'commodity' || !lens.commodity_set) return undefined;
  const set = catalog.commodity_sets[lens.commodity_set] ?? [];
  const key = item && lens.series_by_item?.[item] ? item : lens.default_item;
  return set.find((c) => c.item === key) ?? set[0];
}

export function commodityName(t: TFunction, c: Commodity | undefined): string {
  return c ? t(`commodities.${c.key}`) : '';
}

export function lensTitle(t: TFunction, lens: Lens, catalog: Catalog, item: string | null): string {
  const base = t(`lenses.${lens.id}.title`);
  const c = commodityFor(catalog, lens, item);
  return c ? `${commodityName(t, c)} — ${base}` : base;
}

export function unitLabel(t: TFunction, unit: string): string {
  const key = displayUnit(unit).unitKey;
  return t(`units.${key}`, { defaultValue: unit });
}

export function moduleTitle(t: TFunction, id: string): string {
  return t(`modules.${id}.title`);
}
