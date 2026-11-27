import { useMemo, useRef, useState } from 'react';
import { Chart, lineOption, type ChartHandle } from '../charts/Chart';
import type { MapModel } from '../hooks/useMapModel';
import { useAsync } from '../hooks/useAsync';
import { loadSeries } from '../services/data';
import { useApp } from '../stores/appStore';
import type { Catalog, Value } from '../types/catalog';
import { download, downloadDataUrl, headerRows, slug, toCsv } from '../utils/export';
import { formatCompact, formatFull, scaled } from '../utils/format';
import { areaName, lensTitle } from '../utils/labels';
import { indexToBase } from '../utils/stats';
import { exportLabels } from './CountryProfile';
import { Icon } from './Icon';
import { FlagBadge, Section, toast, useFmt } from './ui';

type Norm = 'absolute' | 'per_capita' | 'indexed';

export function Compare({ model }: { model: MapModel }) {
  const { t, lang, locale, unitText } = useFmt();
  const app = useApp();
  const catalog = app.catalog as Catalog;
  const [norm, setNorm] = useState<Norm>('absolute');
  const chartRef = useRef<ChartHandle>(null);
  const series = model.series;
  const unit = model.meta?.unit ?? '';
  const perCapitaOk = model.lens.aggregation === 'sum' && unit !== '%';
  const pop = useAsync(norm === 'per_capita' && perCapitaOk ? 'pop' : null, () => loadSeries('OA.3010.511'));
  const codes = app.compare;
  const title = lensTitle(t, model.lens, catalog, app.item);

  const computed = useMemo(() => {
    if (!series || codes.length < 2) return null;
    const periods = series.periods;
    let values: Value[][] = codes.map((c) => series.values[String(c)] ?? periods.map(() => null));
    let displayUnit = unitText(unit);
    let fmt = (v: number) => formatCompact(scaled(v, unit), locale);
    let note: string | null = null;
    if (norm === 'per_capita' && perCapitaOk && pop.status === 'ready') {
      const p = pop.data;
      values = values.map((vals, j) => vals.map((v, i) => {
        const pi = p.periods.indexOf(periods[i]);
        const pv = pi >= 0 ? p.values[String(codes[j])]?.[pi] ?? null : null;
        return v === null || pv === null || pv <= 0 ? null : (scaled(v, unit)) / (pv * 1000);
      }));
      displayUnit = `${unitText(unit)} / ${t('units.people')}`;
      fmt = (v: number) => formatFull(v, locale, 3);
    } else if (norm === 'indexed') {
      const r = indexToBase(values);
      if (!r) return { periods, values: [], displayUnit, fmt, note: t('compare.no_common'), common: null };
      values = r.indexed;
      displayUnit = `${periods[r.baseIndex]} = 100`;
      fmt = (v: number) => formatFull(v, locale, 1);
      note = t('compare.indexed');
    }
    let common: number | null = null;
    for (let i = periods.length - 1; i >= 0; i--) if (values.every((v) => v[i] !== null)) { common = i; break; }
    return { periods, values, displayUnit, fmt, note, common };
  }, [series, codes, norm, pop.status, pop.data, unit, locale, perCapitaOk, t, unitText]);

  const option = useMemo(() => computed && computed.values.length
    ? lineOption(computed.periods, codes.map((c, j) => ({ name: areaName(catalog, c, lang), values: computed.values[j], flags: series?.flags[String(c)] })), computed.fmt)
    : null,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [computed, codes, lang, app.theme]);

  const exportCsv = () => {
    if (!computed || !series) return;
    const rows: unknown[][] = [...headerRows({ indicator: `${title} (${t(`compare.${norm}`)})`, unit: computed.displayUnit, period: `${series.periods[0]}–${series.periods.at(-1)}`, meta: model.meta, catalog, labels: exportLabels(t) }), [],
      ['reference_period', ...codes.flatMap((c) => [areaName(catalog, c, 'en'), `flag_${c}`])]];
    series.periods.forEach((p, i) => rows.push([p, ...codes.flatMap((c, j) => [computed.values[j]?.[i] ?? '', series.flags[String(c)]?.[i]?.replace('-', '') ?? ''])]));
    download(`agriworld-compare-${slug(title)}.csv`, toCsv(rows));
    toast(t('share.exported'));
  };

  return (
    <div className="compare" data-testid="compare">
      <Section title={t('compare.title')} actions={computed && <span className="section-actions">
        <button className="icon-btn" onClick={exportCsv} aria-label={t('panel.download_csv')} title={t('panel.download_csv')}><Icon name="download" /></button>
        <button className="icon-btn" onClick={async () => { const p = await chartRef.current?.png(); if (p) downloadDataUrl(`agriworld-compare-${slug(title)}.png`, p); }} aria-label={t('panel.download_png')} title={t('panel.download_png')}><Icon name="layers" /></button>
      </span>}>
        <p className="muted">{t('compare.hint')}</p>
        <ul className="chips">
          {codes.map((c, i) => (
            <li key={c} className="chip" style={{ borderColor: 'var(--line-strong)' }}>
              <span className="chip-key" style={{ background: `var(--series-${i + 1})` }} aria-hidden="true" />
              <button className="link" onClick={() => app.select(c)}>{areaName(catalog, c, lang)}</button>
              <button className="icon-btn small" onClick={() => app.toggleCompare(c)} aria-label={`${t('panel.remove_compare')}: ${areaName(catalog, c, lang)}`}><Icon name="close" size={12} /></button>
            </li>
          ))}
          {app.selected !== null && !codes.includes(app.selected) && catalog.areas[String(app.selected)]?.kind === 'country' && codes.length < 5 && (
            <li><button className="btn small" onClick={() => app.toggleCompare(app.selected as number)}><Icon name="plus" size={14} />{areaName(catalog, app.selected, lang)}</button></li>
          )}
        </ul>
        <div className="seg" role="radiogroup" aria-label={t('compare.normalise')}>
          {(['absolute', 'per_capita', 'indexed'] as Norm[]).map((k) => (
            <button key={k} role="radio" aria-checked={norm === k} className={norm === k ? 'on' : ''} disabled={k === 'per_capita' && !perCapitaOk} onClick={() => setNorm(k)}>{t(`compare.${k}`)}</button>
          ))}
        </div>
        {!perCapitaOk && <p className="muted small">{t('compare.per_capita_unavailable')}</p>}
      </Section>
      {codes.length < 2 && <p className="note">{t('compare.need_two')}</p>}
      {computed && option && (
        <Section title={`${title} · ${computed.displayUnit}`}>
          <Chart ref={chartRef} option={option} height={260} label={`${t('compare.title')}: ${title}`} />
          {computed.common !== null ? (
            <table className="tbl">
              <caption>{t('compare.latest_common', { period: computed.periods[computed.common] })}</caption>
              <thead><tr><th scope="col">{t('panel.country')}</th><th scope="col">{t('panel.value')}</th><th scope="col">{t('panel.flag')}</th></tr></thead>
              <tbody>{codes.map((c, j) => (
                <tr key={c}><th scope="row">{areaName(catalog, c, lang)}</th><td className="num">{computed.fmt(computed.values[j][computed.common as number] as number)}</td>
                  <td><FlagBadge flag={series?.flags[String(c)]?.[computed.common as number]?.replace('-', '') || null} catalog={catalog} /></td></tr>))}
              </tbody>
            </table>
          ) : <p className="note">{t('compare.no_common')}</p>}
          {computed.note && <p className="muted small">{computed.note}</p>}
        </Section>
      )}
    </div>
  );
}
