import { useMemo, useState } from 'react';
import type { MapModel } from '../hooks/useMapModel';
import { useApp } from '../stores/appStore';
import type { Catalog, Observation } from '../types/catalog';
import { download, observationsCsv, slug, toCsv, headerRows } from '../utils/export';
import { formatSigned } from '../utils/format';
import { areaName, lensTitle } from '../utils/labels';
import { cagr, competitionRanks, isRankable, rankObservations } from '../utils/stats';
import { exportLabels } from './CountryProfile';
import { Icon } from './Icon';
import { FlagBadge, Section, toast, useFmt } from './ui';

export function Rankings({ model }: { model: MapModel }) {
  const { t, lang, locale, value } = useFmt();
  const app = useApp();
  const catalog = app.catalog as Catalog;
  const [dir, setDir] = useState<'top' | 'bottom'>('top');
  const [n, setN] = useState<number>(20);
  const [mode, setMode] = useState<'value' | 'growth'>('value');
  const unit = model.meta?.unit ?? '';
  const series = model.series;
  const periods = useMemo(() => series?.periods ?? [], [series]);
  const [baseKey, setBaseKey] = useState<string | null>(null);
  const base = baseKey && periods.includes(baseKey) ? baseKey : periods[Math.max(0, model.periodIndex - 10)];

  const rows = useMemo(() => {
    const obs = [...model.observations.values()];
    if (mode === 'value') return rankObservations(obs, catalog.areas, dir === 'top');
    if (!series) return [];
    const bi = periods.indexOf(base);
    const years = (series.period_end[model.periodIndex] ?? 0) - (series.period_end[bi] ?? 0);
    const growth = obs.filter((o) => isRankable(catalog.areas[String(o.area)])).map((o) => ({ ...o, g: cagr(series.values[String(o.area)]?.[bi] ?? null, o.value, years) }))
      .filter((o): o is Observation & { g: number } => o.g !== null);
    const ranks = competitionRanks(growth, (o) => o.g, dir === 'top');
    return growth.map((o) => ({ ...o, rank: ranks.get(o) as number })).sort((a, b) => a.rank - b.rank);
  }, [model.observations, catalog.areas, dir, mode, series, base, periods, model.periodIndex]);
  const censored = [...model.observations.values()].filter((o) => o.censored && isRankable(catalog.areas[String(o.area)]));
  const shown = n > 0 ? rows.slice(0, n) : rows;
  const title = lensTitle(t, model.lens, catalog, app.item);

  const exportCsv = () => {
    const meta = { indicator: title, unit, period: model.periodKey ?? '', meta: model.meta, catalog, labels: exportLabels(t), notes: [t('rankings.eligibility')] };
    if (mode === 'value') {
      const csv = observationsCsv([...model.observations.values()], meta, (c) => areaName(catalog, c, 'en'));
      download(`agriworld-${slug(title)}-${model.periodKey}.csv`, csv);
    } else {
      const out: unknown[][] = [...headerRows({ ...meta, notes: [t('rankings.growth_note')] }), [], ['rank', 'area_code', 'area', `cagr_${base}_${model.periodKey}_percent`]];
      rows.forEach((r) => out.push([r.rank, r.area, areaName(catalog, r.area, 'en'), (r as { g?: number }).g?.toFixed(3)]));
      download(`agriworld-${slug(title)}-growth.csv`, toCsv(out));
    }
    toast(t('share.exported'));
  };

  return (
    <div className="rankings" data-testid="rankings">
      <Section title={`${t('rankings.title')} · ${title}`} actions={<button className="icon-btn" onClick={exportCsv} aria-label={t('panel.download_csv')} title={t('panel.download_csv')}><Icon name="download" /></button>}>
        <div className="controls">
          <div className="seg" role="radiogroup" aria-label={t('rankings.title')}>
            <button role="radio" aria-checked={mode === 'value'} className={mode === 'value' ? 'on' : ''} onClick={() => setMode('value')}>{t('rankings.by_value')}</button>
            <button role="radio" aria-checked={mode === 'growth'} className={mode === 'growth' ? 'on' : ''} onClick={() => setMode('growth')} disabled={app.timeMode === 'latest'}>{t('rankings.by_growth')}</button>
          </div>
          <div className="seg" role="radiogroup" aria-label={`${t('rankings.top')} / ${t('rankings.bottom')}`}>
            <button role="radio" aria-checked={dir === 'top'} className={dir === 'top' ? 'on' : ''} onClick={() => setDir('top')}>{t('rankings.top')}</button>
            <button role="radio" aria-checked={dir === 'bottom'} className={dir === 'bottom' ? 'on' : ''} onClick={() => setDir('bottom')}>{t('rankings.bottom')}</button>
          </div>
          <select value={n} onChange={(e) => setN(Number(e.target.value))} aria-label="N">
            <option value={10}>10</option><option value={20}>20</option><option value={0}>{t('rankings.all')}</option>
          </select>
          {mode === 'growth' && (
            <select value={base} onChange={(e) => setBaseKey(e.target.value)} aria-label={t('time.base')}>
              {periods.slice(0, model.periodIndex).map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          )}
        </div>
        <p className="muted small">{mode === 'growth' ? `${t('rankings.growth_label', { from: base, to: model.periodKey })}. ${t('rankings.growth_note')}` : `${model.periodKey}${model.mixed.mixed ? ` · ${t('legend.latest_note', { from: model.mixed.periods[0], to: model.mixed.periods.at(-1) })}` : ''}`}</p>
        <table className="tbl ranking-table">
          <caption className="sr-only">{title}</caption>
          <thead><tr><th scope="col">{t('panel.rank')}</th><th scope="col">{t('panel.country')}</th><th scope="col">{mode === 'growth' ? t('units.pct_year') : t('panel.value')}</th><th scope="col">{t('panel.period')}</th><th scope="col">{t('panel.flag')}</th></tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.area} className={r.area === app.selected ? 'sel' : ''}>
                <td>{r.rank}</td>
                <th scope="row"><button className="link" onClick={() => app.select(r.area)}>{areaName(catalog, r.area, lang)}</button></th>
                <td className="num">{mode === 'growth' ? formatSigned((r as { g?: number }).g ?? 0, locale, 2) : value(r.value, unit)}</td>
                <td>{r.periodLabel}</td>
                <td><FlagBadge flag={r.flag} catalog={catalog} /></td>
              </tr>
            ))}
            {mode === 'value' && dir === 'top' && n === 0 && censored.map((o) => (
              <tr key={`c${o.area}`} className="muted"><td>—</td><th scope="row">{areaName(catalog, o.area, lang)}</th><td className="num">{o.censored}</td><td>{o.periodLabel}</td><td><FlagBadge flag={o.flag} catalog={catalog} /></td></tr>
            ))}
          </tbody>
        </table>
        <p className="muted small">{t('rankings.eligible', { n: rows.length })}. {t('rankings.eligibility')}</p>
      </Section>
    </div>
  );
}
