// Locale-aware number formatting. Display units are scaled for readability; exports keep source units.
export interface DisplayUnit {
  factor: number;
  unitKey: string;
}

// Published unit → (multiplier to base unit, translation key of the base unit)
const UNIT_SCALES: Record<string, DisplayUnit> = {
  t: { factor: 1, unitKey: 't' },
  ha: { factor: 1, unitKey: 'ha' },
  '1000 ha': { factor: 1000, unitKey: 'ha' },
  'kg/ha': { factor: 1, unitKey: 'kg_ha' },
  An: { factor: 1, unitKey: 'head' },
  '1000 No': { factor: 1000, unitKey: 'people' },
  'million No': { factor: 1e6, unitKey: 'people' },
  No: { factor: 1, unitKey: 'number' },
  kt: { factor: 1000, unitKey: 't_co2eq' },
  '1000 USD': { factor: 1000, unitKey: 'usd' },
  USD: { factor: 1, unitKey: 'usd' },
  '%': { factor: 1, unitKey: 'percent' },
  'kg/cap': { factor: 1, unitKey: 'kg_cap' },
  'ha/cap': { factor: 1, unitKey: 'ha_cap' },
  'kcal/cap/d': { factor: 1, unitKey: 'kcal_cap_d' },
  'g/cap/d': { factor: 1, unitKey: 'g_cap_d' },
  'Int$ (PPP) per person per day': { factor: 1, unitKey: 'ppp_day' },
  't CO2eq/cap': { factor: 1, unitKey: 't_co2eq_cap' },
};

export function displayUnit(unit: string): DisplayUnit {
  return UNIT_SCALES[unit] ?? { factor: 1, unitKey: unit };
}

const formatters = new Map<string, Intl.NumberFormat>();
function nf(locale: string, opts: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = locale + JSON.stringify(opts);
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, opts);
    formatters.set(key, f);
  }
  return f;
}

/** Compact human-readable number, e.g. 3.13 billion / 3,13 Md. */
export function formatCompact(v: number, locale: string): string {
  const abs = Math.abs(v);
  if (abs < 10_000) return nf(locale, { maximumSignificantDigits: abs < 10 ? 3 : 4 }).format(v);
  return nf(locale, { notation: 'compact', compactDisplay: 'long', maximumSignificantDigits: 3 }).format(v);
}

/** Full-precision formatting for tables and exports in the reader's locale. */
export function formatFull(v: number, locale: string, maxFractionDigits = 2): string {
  return nf(locale, { maximumFractionDigits: Math.abs(v) < 1 ? 4 : maxFractionDigits }).format(v);
}

export function formatPercent(v: number, locale: string, digits = 1): string {
  return `${nf(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v)}${locale.startsWith('fr') ? '\u00a0%' : '%'}`;
}

export function formatSigned(v: number, locale: string, digits = 1): string {
  return nf(locale, { signDisplay: 'exceptZero', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
}

/** Value scaled to its display unit. */
export function scaled(v: number, unit: string): number {
  return v * displayUnit(unit).factor;
}

export function formatDate(iso: string | null | undefined, locale: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long', day: 'numeric' }).format(d);
}

/** Signed percentage with locale-appropriate spacing: '+4.7%' (en), '+4,7 %' (fr). */
export function formatSignedPercent(v: number, locale: string, digits = 1): string {
  return `${formatSigned(v, locale, digits)}${locale.startsWith('fr') ? ' %' : '%'}`;
}
