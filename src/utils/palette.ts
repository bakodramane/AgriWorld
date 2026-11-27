// Map and chart colours. Ramps were validated with the dataviz palette validator
// (monotone lightness, single hue, adjacent ΔL ≥ 0.06, light end ≥ 2:1 against the ocean surface).
export const PALETTE = {
  light: {
    ocean: '#6f97aa',
    land: '#ece6d6', // no data
    border: '#7b8a78',
    borderStrong: '#22261f',
    hover: '#1f2a1c',
    selected: '#b07a12',
    disputed: '#c9c2b0',
    graticule: 'rgba(255,255,255,0.18)',
    seq: ['#c8ddb0', '#a9cc84', '#87b660', '#64994a', '#467b38', '#2c5e2b', '#173f1d'],
    seqBad: ['#efcfa6', '#e6b27f', '#d9925b', '#c3733f', '#a3552b', '#7c3b1f', '#542414'],
    div: ['#1d5a86', '#4f8db8', '#a7c9e0', '#d8d4cb', '#e7b08d', '#c86c3c', '#8a361b'],
    censored: '#e9efe0',
    symbol: 'rgba(176,122,18,0.55)',
    symbolStroke: '#fff8e6',
    series: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac'],
  },
  dark: {
    ocean: '#0f1a22',
    land: '#283037',
    border: '#4d5a52',
    borderStrong: '#efe8d6',
    hover: '#f6efdc',
    selected: '#e2b75c',
    disputed: '#3b4046',
    graticule: 'rgba(255,255,255,0.05)',
    seq: ['#3c5a35', '#4a7339', '#5a8d3f', '#6da748', '#88bf58', '#a9d374', '#cfe79f'],
    seqBad: ['#6b4128', '#86502c', '#a26131', '#bd7539', '#d48c46', '#e5a75c', '#f1c682'],
    div: ['#a9cde6', '#6fa3c9', '#3f6f92', '#3b3b38', '#9a5a39', '#cf7a4c', '#f2b08a'],
    censored: '#33452f',
    symbol: 'rgba(226,183,92,0.55)',
    symbolStroke: '#0f1a22',
    series: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b'],
  },
} as const;

export type ThemeName = keyof typeof PALETTE;
export type Palette = (typeof PALETTE)[ThemeName];

/** Pick `n` colours spread evenly across a ramp (keeps both ends). */
export function rampSlice(ramp: readonly string[], n: number): string[] {
  if (n >= ramp.length) return [...ramp];
  if (n <= 1) return [ramp[Math.floor(ramp.length / 2)]];
  return Array.from({ length: n }, (_, i) => ramp[Math.round((i * (ramp.length - 1)) / (n - 1))]);
}

/** Diverging ramp of `2k+1` classes with the neutral midpoint kept at the centre. */
export function divergingSlice(ramp: readonly string[], negClasses: number, posClasses: number): string[] {
  const mid = Math.floor(ramp.length / 2);
  const neg = ramp.slice(0, mid).slice(mid - negClasses);
  const pos = ramp.slice(mid + 1, mid + 1 + posClasses);
  return [...neg, ramp[mid], ...pos];
}
