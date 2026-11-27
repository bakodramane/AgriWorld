import { useState } from 'react';
import type { MapModel } from '../hooks/useMapModel';
import { resolvedTheme, useApp } from '../stores/appStore';
import type { Catalog } from '../types/catalog';
import { formatCompact, formatSigned, scaled } from '../utils/format';
import { lensTitle } from '../utils/labels';
import { PALETTE } from '../utils/palette';
import { useFmt } from './ui';

export function Legend({ model }: { model: MapModel }) {
  const { t, locale, unitText } = useFmt();
  const app = useApp();
  const catalog = app.catalog as Catalog;
  const p = PALETTE[resolvedTheme(app.theme)];
  const unit = model.meta?.unit ?? '';
  const isChange = model.view === 'change';
  const fmt = (v: number) => (isChange ? `${formatSigned(v, locale, 0)} %` : formatCompact(scaled(v, unit), locale));
  const label = (from: number | null, to: number | null) =>
    from === null && to !== null ? t('legend.less_than', { v: fmt(to) }) : to === null && from !== null ? t('legend.at_least', { v: fmt(from) }) : t('legend.class_range', { from: fmt(from ?? 0), to: fmt(to ?? 0) });
  const base = model.baseIndex !== null ? model.series?.periods[model.baseIndex] : null;
  const note = model.lens.note_key;
  const [expanded, setExpanded] = useState(() => typeof window === 'undefined' || window.innerWidth > 760);
  return (
    <section className={`legend panel ${expanded ? '' : 'collapsed'}`} aria-label={t('legend.title')} data-testid="legend">
      <button className="legend-toggle" onClick={() => setExpanded((e) => !e)} aria-expanded={expanded}>
        <span className="legend-strip" aria-hidden="true">{model.classes.map((c, i) => <span key={i} style={{ background: c.color }} />)}</span>
        <span className="sr-only">{t('legend.title')}</span>
      </button>
      <h2 className="legend-title">{lensTitle(t, model.lens, catalog, app.item)}</h2>
      <p className="legend-sub">
        {isChange ? t('legend.change_title', { base }) : unitText(unit)} · <strong>{model.periodKey}</strong>
        {model.meta?.period_type === 'multi_year' && <> · {t('time.periods_note')}</>}
      </p>
      {model.status === 'loading' && !model.series && <p className="muted">{t('panel.loading')}</p>}
      <ul className="legend-classes">
        {model.classes.map((c, i) => (
          <li key={i}><span className="swatch" style={{ background: c.color }} />{label(c.from, c.to)}</li>
        ))}
        {model.censoredAreas.size > 0 && !isChange && <li><span className="swatch" style={{ background: p.censored }} />{t('map.censored_legend')}</li>}
        <li><span className="swatch" style={{ background: p.land }} />{t('map.no_data')}</li>
        <li><span className="swatch swatch-hatch" />{t('map.disputed_legend')}</li>
      </ul>
      {model.mixed.mixed && <p className="legend-warn" role="note">{t('legend.latest_note', { from: model.mixed.periods[0], to: model.mixed.periods[model.mixed.periods.length - 1] })}</p>}
      <details className="legend-details">
        <summary>{t('panel.source')}: FAOSTAT {model.meta?.domain} · {t('panel.countries_with_data', { n: model.countriesWithData })}</summary>
        {model.meta?.derived && <p className="legend-note">{t('words.derived')}: {model.meta.formula}</p>}
        {note && <p className="legend-note">{t(`almanac.${note}`)}</p>}
        {app.atlasTexture && !app.lowBandwidth && <p className="legend-note">{t('map.texture_note')}</p>}
      </details>
    </section>
  );
}
