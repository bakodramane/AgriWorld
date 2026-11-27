// Exports always carry indicator, unit, reference period, source, flags, methodological notes and
// retrieval date, plus attribution for every layer included (FAOSTAT, Natural Earth).
import type { Catalog, Observation, SeriesMeta } from '../types/catalog';

export interface ExportMeta {
  indicator: string;
  unit: string;
  period: string;
  meta?: SeriesMeta;
  catalog: Catalog;
  labels: { indicator: string; unit: string; period: string; source: string; retrieved: string; flagsNote: string; disclaimer: string };
  notes?: string[];
}

/** RFC 4180 field escaping; also neutralises spreadsheet formula injection. */
export function csvField(v: unknown): string {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s)) s = `'${s}`;
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: unknown[][]): string {
  return rows.map((r) => r.map(csvField).join(',')).join('\r\n');
}

export function sourceCitation(meta: SeriesMeta | undefined, catalog: Catalog): string {
  if (!meta) return 'FAO. FAOSTAT. Licence: CC-BY-4.0.';
  const ds = catalog.release.datasets[meta.domain];
  const year = (ds?.date_update ?? '').slice(0, 4) || 'n.d.';
  const accessed = (ds?.downloaded_at ?? catalog.release.prepared_at).slice(0, 10);
  return `FAO. ${year}. FAOSTAT: ${meta.domain_name}. Accessed on ${accessed}. ${meta.source_url} Licence: CC-BY-4.0.`;
}

export function headerRows(m: ExportMeta): unknown[][] {
  const rows: unknown[][] = [
    [`# ${m.labels.indicator}`, m.indicator],
    [`# ${m.labels.unit}`, m.unit],
    [`# ${m.labels.period}`, m.period],
    [`# ${m.labels.source}`, sourceCitation(m.meta, m.catalog)],
  ];
  if (m.meta) rows.push(['# FAOSTAT codes', `domain ${m.meta.domain}; item ${m.meta.item_code}; element ${m.meta.element_code}`]);
  if (m.meta?.formula) rows.push(['# Derivation', m.meta.formula]);
  rows.push([`# ${m.labels.retrieved}`, m.catalog.release.prepared_at]);
  rows.push(['# Flags', m.labels.flagsNote]);
  (m.notes ?? []).forEach((n) => rows.push(['# Note', n]));
  rows.push(['#', m.labels.disclaimer]);
  return rows;
}

export function observationsCsv(obs: Observation[], m: ExportMeta, areaLabel: (code: number) => string): string {
  const rows: unknown[][] = [...headerRows(m), []];
  rows.push(['area_code', 'm49', 'iso3', 'area', 'area_type', 'reference_period', 'value', 'unit', 'flag', 'status', 'note']);
  for (const o of [...obs].sort((a, b) => areaLabel(a.area).localeCompare(areaLabel(b.area)))) {
    const a = m.catalog.areas[String(o.area)];
    const status = o.censored ? 'censored' : o.flag ? m.catalog.flags[o.flag]?.status ?? '' : '';
    rows.push([o.area, a?.m49 ?? '', a?.iso3 ?? '', areaLabel(o.area), a?.kind ?? '', o.periodLabel, o.censored ?? (o.value ?? ''), m.unit, o.flag ?? '', status, o.note ?? '']);
  }
  return toCsv(rows);
}

export function download(filename: string, content: string | Blob, type = 'text/csv;charset=utf-8') {
  const blob = typeof content === 'string' ? new Blob(['﻿', content], { type }) : content;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadDataUrl(filename: string, dataUrl: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

/** Compose the map canvas with title, legend, source and attribution into a PNG. */
export function composeMapPng(
  mapCanvas: HTMLCanvasElement,
  title: string,
  subtitle: string,
  legend: { color: string; label: string }[],
  footer: string[],
  colors: { bg: string; ink: string; muted: string },
): string {
  const scale = 2;
  const w = mapCanvas.width / (window.devicePixelRatio || 1);
  const h = mapCanvas.height / (window.devicePixelRatio || 1);
  const head = 64, foot = 26 + footer.length * 16, legendH = 28;
  const c = document.createElement('canvas');
  c.width = w * scale;
  c.height = (h + head + foot + legendH) * scale;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  ctx.scale(scale, scale);
  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, w, h + head + foot + legendH);
  ctx.fillStyle = colors.ink;
  ctx.font = '600 20px Georgia, serif';
  ctx.fillText(title, 16, 30);
  ctx.fillStyle = colors.muted;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(subtitle, 16, 52);
  ctx.drawImage(mapCanvas, 0, head, w, h);
  let x = 16;
  const ly = head + h + 10;
  ctx.font = '11px system-ui, sans-serif';
  for (const item of legend) {
    ctx.fillStyle = item.color;
    ctx.fillRect(x, ly, 14, 10);
    ctx.fillStyle = colors.ink;
    ctx.fillText(item.label, x + 18, ly + 9);
    x += 26 + ctx.measureText(item.label).width;
    if (x > w - 120) break;
  }
  ctx.fillStyle = colors.muted;
  footer.forEach((line, i) => ctx.fillText(line, 16, head + h + legendH + 18 + i * 16));
  return c.toDataURL('image/png');
}
