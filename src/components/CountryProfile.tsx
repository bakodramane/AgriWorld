import { useMemo, useRef } from 'react';
import { Chart, lineOption, type ChartHandle } from '../charts/Chart';
import type { MapModel } from '../hooks/useMapModel';
import { useAsync } from '../hooks/useAsync';
import { loadProfile } from '../services/data';
import { lensSeriesId, useApp } from '../stores/appStore';
import type { AreaProfile, Catalog, ProfileSeries } from '../types/catalog';
import { download, downloadDataUrl, headerRows, slug, toCsv } from '../utils/export';
import { formatCompact, scaled } from '../utils/format';
import { areaName, lensTitle } from '../utils/labels';
import { Icon } from './Icon';
import { FlagBadge, Section, toast, useFmt } from './ui';

function latest(s: ProfileSeries | undefined): { i: number; v: number | null; c?: string; f: string; p: string } | null {
  if (!s) return null;
  for (let i = s.v.length - 1; i >= 0; i--) {
    const c = s.c?.[String(i)];
    if (s.v[i] !== null || c) return { i, v: s.v[i], c, f: s.f[i], p: s.l?.[String(i)] ?? s.p[i] };
  }
  return null;
}

const KEY_FIGURES: [string, string][] = [
  ['OA.3010.511', 'headline.OA.3010.511'],
  ['RL.6610.5110', 'lenses.agri_land.title'],
  ['RL.6620.5110', 'lenses.cropland.title'],
  ['RL.6646.5110', 'lenses.forest_land.title'],
  ['FS.210041.6121', 'lenses.pou.title'],
  ['OEA.21156.6121', 'lenses.ag_employment_share.title'],
  ['TCL.1882@balance', 'lenses.agri_trade_balance.title'],
  ['GT.6518.723113', 'lenses.afs_emissions.title'],
];

export function CountryProfile({ code, model }: { code: number; model: MapModel }) {
  const { t, lang, value, unitText, locale } = useFmt();
  const app = useApp();
  const catalog = app.catalog as Catalog;
  const area = catalog.areas[String(code)];
  const res = useAsync(`p${code}`, () => loadProfile(code));
  const regionRes = useAsync(area?.region ? `p${area.region}` : null, () => loadProfile(area?.region as number));
  const worldRes = useAsync('p5000', () => loadProfile(5000));
  const prof: AreaProfile | undefined = res.status === 'ready' && res.data.code === code ? res.data : undefined;
  const lensChart = useRef<ChartHandle>(null);
  const name = areaName(catalog, code, lang);
  const sid = lensSeriesId(model.lens, app.item) as string;
  const meta = catalog.series[sid];
  const unit = meta?.unit ?? '';
  const fmtV = (v: number) => formatCompact(scaled(v, unit), locale);

  const trend = useMemo(() => {
    if (!prof?.series[sid]) return null;
    const s = prof.series[sid];
    const lines = [{ name, values: s.v, flags: s.f }];
    // Regional and world comparison only for intensive (ratio) indicators, where levels are comparable.
    if (model.lens.aggregation === 'ratio' || meta?.unit === '%') {
      const r = regionRes.status === 'ready' ? regionRes.data.series[sid] : undefined;
      const w = worldRes.status === 'ready' ? worldRes.data.series[sid] : undefined;
      if (r && area?.region) lines.push({ name: areaName(catalog, area.region, lang), values: r.v, flags: r.f });
      if (w) lines.push({ name: areaName(catalog, 5000, lang), values: w.v, flags: w.f });
    }
    return lineOption(s.p, lines, fmtV, { highlight: model.periodKey ?? undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prof, sid, regionRes.status, worldRes.status, lang, model.periodKey, model.lens]);

  if (!area) return null;
  const ranks = prof?.ranks ?? {};
  const kindNote = area.kind === 'historical' ? t('panel.historical_entity', { year: area.valid_until })
    : area.kind === 'composite' ? t('panel.composite_entity', { note: area.note })
    : area.kind === 'region' || area.kind === 'group' ? t('panel.aggregate_entity') : null;

  const crops = (catalog.commodity_sets.crops ?? []).filter((c) => !c.group).map((c) => {
    const id = `QCL.${c.item}.5510`;
    const l = latest(prof?.series[id]);
    return { c, id, l, rank: ranks[id], share: latest(prof?.series[`${id}@share_of_world`]) };
  }).filter((r) => r.l?.v).sort((a, b) => (b.l?.v ?? 0) - (a.l?.v ?? 0)).slice(0, 6);
  const livestock = (catalog.commodity_sets.livestock_stocks ?? []).map((c) => {
    const id = `QCL.${c.item}.${c.element}`;
    return { c, id, l: latest(prof?.series[id]), rank: ranks[id] };
  }).filter((r) => r.l?.v).sort((a, b) => (a.rank?.rank ?? 999) - (b.rank?.rank ?? 999)).slice(0, 5);

  const lineFor = (ids: [string, string][]) => {
    const present = ids.filter(([id]) => prof?.series[id]);
    if (!present.length || !prof) return null;
    const p = [...new Set(present.flatMap(([id]) => prof.series[id].p))].sort();
    const u = catalog.series[present[0][0]]?.unit ?? '';
    return { option: lineOption(p, present.map(([id, label]) => ({ name: t(label), values: alignTo(p, prof.series[id]), flags: alignFlags(p, prof.series[id]) })), (v) => formatCompact(scaled(v, u), locale)), unit: u };
  };
  const land = lineFor([['RL.6610.5110', 'lenses.agri_land.title'], ['RL.6620.5110', 'lenses.cropland.title'], ['RL.6655.5110', 'lenses.pastures.title'], ['RL.6646.5110', 'lenses.forest_land.title']]);
  const food = lineFor([['FS.210041.6121', 'lenses.pou.title'], ['FS.210091.6121', 'lenses.fies_mod_sev.title']]);
  const trade = lineFor([['TCL.1882.5622', 'lenses.agri_imports_value.title'], ['TCL.1882.5922', 'lenses.agri_exports_value.title']]);
  const env = lineFor([['GT.6518.723113', 'lenses.afs_emissions.title'], ['GT.6996.723113', 'lenses.farm_gate_emissions.title']]);
  const census = ['WCAD.27002.60850', 'WCAD.27002.5017', 'WCAD.2700510.62020'].filter((id) => prof?.series[id]);

  const exportCsv = () => {
    if (!prof) return;
    const rows: unknown[][] = [...headerRows({ indicator: name, unit: '', period: '', catalog, labels: exportLabels(t) }), [],
      ['series_id', 'domain', 'item_code', 'item', 'element_code', 'unit', 'reference_period', 'value', 'flag']];
    for (const [id, s] of Object.entries(prof.series)) {
      const m = catalog.series[id];
      s.p.forEach((p, i) => {
        const c = s.c?.[String(i)];
        if (s.v[i] === null && !c && s.f[i] === '-') return;
        rows.push([id, m?.domain, m?.item_code, m?.item.en, m?.element_code, m?.unit, s.l?.[String(i)] ?? p, c ?? s.v[i] ?? '', s.f[i] === '-' ? '' : s.f[i]]);
      });
    }
    download(`agriworld-profile-${slug(name)}.csv`, toCsv(rows));
    toast(t('share.exported'));
  };

  return (
    <article className="profile" aria-label={`${t('nav.profile')}: ${name}`} data-testid="profile">
      <header className="profile-head">
        <div>
          <h2>{name}</h2>
          <p className="muted">
            {area.region ? areaName(catalog, area.region, lang) : ''}{area.iso3 ? ` · ${area.iso3}` : ''}{area.m49 ? ` · M49 ${area.m49}` : ''} · FAOSTAT {code}
          </p>
        </div>
        <div className="profile-actions">
          {area.kind === 'country' && (
            <button className="btn" onClick={() => useApp.getState().toggleCompare(code)} aria-pressed={app.compare.includes(code)}>
              <Icon name={app.compare.includes(code) ? 'minus' : 'plus'} />{app.compare.includes(code) ? t('panel.remove_compare') : t('panel.add_compare')}
            </button>
          )}
          <button className="icon-btn" onClick={exportCsv} title={t('panel.download_csv')} aria-label={t('panel.download_csv')}><Icon name="download" /></button>
          <button className="icon-btn" onClick={() => window.print()} title={t('panel.print')} aria-label={t('panel.print')}><Icon name="print" /></button>
          <button className="icon-btn" onClick={() => { void navigator.clipboard?.writeText(window.location.href); toast(t('share.copied')); }} title={t('panel.share_profile')} aria-label={t('panel.share_profile')}><Icon name="link" /></button>
        </div>
      </header>
      {kindNote && <p className="note" role="note">{kindNote}</p>}
      {res.status === 'loading' && !prof && <p className="muted">{t('panel.loading')}</p>}
      {res.status === 'error' && <p className="note">{t('app.error_body')} <button className="link" onClick={res.retry}>{t('app.retry')}</button></p>}

      {prof && (
        <>
          <Section title={t('panel.key_figures')}>
            <dl className="cards">
              {KEY_FIGURES.filter(([id]) => latest(prof.series[id])).map(([id, label]) => {
                const l = latest(prof.series[id]);
                const u = catalog.series[id]?.unit ?? '';
                const r = ranks[id];
                return (
                  <div className="card" key={id}>
                    <dt>{t(label)}</dt>
                    <dd><strong>{l?.c ? `${l.c} ${unitText(u)}` : value(l?.v, u)}</strong></dd>
                    <dd className="card-meta">{l?.p} <FlagBadge flag={l?.f !== '-' ? l?.f : null} catalog={catalog} />{r && r.period === l?.p ? <> · {t('panel.global_rank')} {t('panel.rank_of', { rank: r.rank, of: r.of })}</> : null}</dd>
                  </div>
                );
              })}
            </dl>
          </Section>

          <Section title={`${lensTitle(t, model.lens, catalog, app.item)}`} actions={trend && (
            <span className="section-actions">
              <button className="icon-btn" aria-label={t('panel.download_svg')} title={t('panel.download_svg')} onClick={() => { const s = lensChart.current?.svg(); if (s) download(`agriworld-${slug(name)}-${slug(sid)}.svg`, s, 'image/svg+xml'); }}><Icon name="download" size={16} /></button>
              <button className="icon-btn" aria-label={t('panel.download_png')} title={t('panel.download_png')} onClick={async () => { const p = await lensChart.current?.png(); if (p) downloadDataUrl(`agriworld-${slug(name)}-${slug(sid)}.png`, p); }}><Icon name="layers" size={16} /></button>
            </span>
          )}>
            {trend ? <Chart ref={lensChart} option={trend} label={`${lensTitle(t, model.lens, catalog, app.item)} — ${name}`} /> : <p className="muted">{t('panel.no_data_country')}</p>}
            {ranks[sid] && <p className="muted small">{t('panel.global_rank')} {ranks[sid].period}: {t('panel.rank_of', { rank: ranks[sid].rank, of: ranks[sid].of })}</p>}
            <p className="muted small">{t('panel.source')}: FAOSTAT {meta?.domain} · {unitText(unit)}</p>
          </Section>

          {crops.length > 0 && (
            <Section title={t('panel.major_crops')}>
              <table className="tbl">
                <thead><tr><th scope="col">{t('nav.commodity')}</th><th scope="col">{t('lenses.crop_production.title')}</th><th scope="col">{t('panel.share')}</th><th scope="col">{t('panel.global_rank')}</th></tr></thead>
                <tbody>{crops.map((r) => (
                  <tr key={r.id}>
                    <th scope="row"><button className="link" onClick={() => { useApp.setState({ moduleId: 'crops' }); useApp.getState().setLens('crop_production', r.c.item); }}><Icon name={r.c.icon} size={14} /> {t(`commodities.${r.c.key}`)}</button></th>
                    <td>{value(r.l?.v, 't')} <span className="muted">{r.l?.p}</span></td>
                    <td>{r.share?.v != null ? `${r.share.v.toFixed(1)} %` : '—'}</td>
                    <td>{r.rank && r.rank.period === r.l?.p ? t('panel.rank_of', { rank: r.rank.rank, of: r.rank.of }) : '—'}</td>
                  </tr>))}
                </tbody>
              </table>
            </Section>
          )}

          {livestock.length > 0 && (
            <Section title={t('panel.main_livestock')}>
              <ul className="chips">{livestock.map((r) => (
                <li key={r.id} className="chip"><Icon name={r.c.icon} size={16} /> {t(`commodities.${r.c.key}`)}: <strong>{value(r.l?.v, 'An')}</strong> <span className="muted">{r.l?.p}{r.rank && r.rank.period === r.l?.p ? ` · #${r.rank.rank}` : ''}</span></li>
              ))}</ul>
            </Section>
          )}

          {land && <Section title={t('panel.land_use')}><Chart option={land.option} label={`${t('panel.land_use')} — ${name}`} /><p className="muted small">{t('lenses.agri_land.def')}</p></Section>}
          {food && <Section title={t('panel.food_security')}><Chart option={food.option} label={`${t('panel.food_security')} — ${name}`} /><p className="muted small">{t('almanac.pou_vs_fies')}</p></Section>}
          {trade && <Section title={t('panel.trade')}><Chart option={trade.option} label={`${t('panel.trade')} — ${name}`} /></Section>}
          {env && <Section title={t('panel.environment')}><Chart option={env.option} label={`${t('panel.environment')} — ${name}`} /><p className="muted small">{t('almanac.emissions_boundary')}</p></Section>}

          <Section title={t('panel.census')}>
            {census.length === 0 ? <p className="muted">{t('panel.census_none')}</p> : (
              <table className="tbl">
                <thead><tr><th scope="col">{t('time.census_rounds')}</th>{census.map((id) => <th scope="col" key={id}>{t(`lenses.${catalog.series[id]?.lens ?? (id.endsWith('60850') ? 'holdings_number' : id.endsWith('5017') ? 'holdings_avg_area' : 'female_holders_share')}.title`)}</th>)}</tr></thead>
                <tbody>
                  {prof.series[census[0]].p.map((round, i) => {
                    const cells = census.map((id) => prof.series[id]);
                    if (cells.every((s) => s.v[i] === null)) return null;
                    const year = cells.map((s) => s.l?.[String(i)]).find(Boolean);
                    return (
                      <tr key={round}><th scope="row">{round}{year ? ` (${year})` : ''}</th>{cells.map((s, j) => <td key={j}>{value(s.v[i], catalog.series[census[j]].unit, true)}</td>)}</tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Section>
        </>
      )}
    </article>
  );
}

function alignTo(periods: string[], s: ProfileSeries): (number | null)[] {
  const map = new Map(s.p.map((p, i) => [p, s.v[i]]));
  return periods.map((p) => map.get(p) ?? null);
}

function alignFlags(periods: string[], s: ProfileSeries): string {
  const map = new Map(s.p.map((p, i) => [p, s.f[i]]));
  return periods.map((p) => map.get(p) ?? '-').join('');
}

export function exportLabels(t: (k: string) => string) {
  return {
    indicator: t('export.indicator'), unit: t('export.unit'), period: t('export.period'), source: t('export.source'),
    retrieved: t('export.retrieved'), flagsNote: t('export.flags_note'), disclaimer: t('export.disclaimer'),
  };
}
