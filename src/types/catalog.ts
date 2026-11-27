// Types for the static assets produced by the data pipeline (pipelines/agriworld_pipeline/publication).

export interface Localised {
  en: string;
  fr?: string | null;
}

export type PeriodType = 'annual' | 'multi_year' | 'census';
export type AreaKind = 'country' | 'region' | 'group' | 'composite' | 'historical';

export interface SeriesMeta {
  domain: string;
  domain_name: string;
  item_code: string;
  item: Localised;
  element_code: string;
  element: Localised;
  unit: string;
  period_type: PeriodType;
  source_url: string;
  last_update: string | null;
  flags_used: string[];
  periods: string[];
  n_areas: number;
  n_countries: number;
  derived?: 'share_of_world' | 'per_capita' | 'difference';
  inputs?: string[];
  formula?: string;
  lens?: string;
  projection_note?: string;
}

export interface Lens {
  id: string;
  kind: 'single' | 'commodity';
  series?: string;
  series_by_item?: Record<string, string>;
  commodity_set?: string;
  default_item?: string;
  scale: 'sequential' | 'diverging';
  aggregation?: 'sum' | 'ratio';
  symbol?: 'proportional';
  reverse_good?: boolean;
  note_key?: string;
  derived?: string;
  unit?: string;
  modules: string[];
  period?: 'census';
  concept?: 'stock' | 'flow';
}

export interface Module {
  id: string;
  icon: string;
  lenses: string[];
  default_lens: string;
}

export interface Commodity {
  item: string;
  key: string;
  icon: string;
  group?: boolean;
  element?: string;
  trade_item?: string;
}

export interface Area {
  code: number;
  m49?: string;
  name_en: string;
  name_fr?: string;
  kind: AreaKind;
  iso3?: string;
  geometry_id?: string;
  region?: number;
  continent?: number;
  successors?: number[];
  valid_until?: number;
  note?: string;
}

export interface FlagInfo {
  en: string;
  fr?: string | null;
  status: string;
}

export interface Headline {
  series: string;
  period: string;
  value: number;
  unit: string;
  flag: string | null;
}

export interface ReleaseInfo {
  pipeline_version: string;
  prepared_at: string;
  datasets: Record<string, { name: string; date_update: string | null; url: string; downloaded_at: string | null; sha256: string | null }>;
  max_reference_year: number;
  licence: string;
  boundaries: string;
}

export interface Catalog {
  release: ReleaseInfo;
  modules: Module[];
  lenses: Record<string, Lens>;
  commodity_sets: Record<string, Commodity[]>;
  series: Record<string, SeriesMeta>;
  areas: Record<string, Area>;
  flags: Record<string, FlagInfo>;
  headlines: Headline[];
}

export type Value = number | null;

export interface SeriesData {
  id: string;
  unit: string;
  periods: string[];
  period_start: number[];
  period_end: number[];
  values: Record<string, Value[]>;
  flags: Record<string, string>;
  censored?: Record<string, Record<string, string>>;
  notes?: Record<string, Record<string, string>>;
  period_labels?: Record<string, Record<string, string>>;
}

export interface ProfileSeries {
  p: string[];
  v: Value[];
  f: string;
  c?: Record<string, string>;
  l?: Record<string, string>;
}

export interface AreaProfile {
  code: number;
  series: Record<string, ProfileSeries>;
  ranks: Record<string, { period: string; rank: number; of: number }>;
}

/** One observation resolved for display: value plus everything needed to qualify it. */
export interface Observation {
  area: number;
  value: Value;
  flag: string | null;
  censored: string | null;
  period: string;
  periodLabel: string; // actual census year or period label
  note?: string;
}
