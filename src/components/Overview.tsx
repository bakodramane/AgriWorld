import { useMemo } from 'react';
import type { MapModel } from '../hooks/useMapModel';
import { useApp } from '../stores/appStore';
import type { Catalog } from '../types/catalog';
import { formatCompact, formatPercent, scaled } from '../utils/format';
import { areaName, lensTitle } from '../utils/labels';
import { rankObservations, topShare } from '../utils/stats';
import { Icon } from './Icon';
import { FlagBadge, Section, useFmt } from './ui';

export function Overview({ model, onAlmanac }: { model: MapModel; onAlmanac: () => void }) {
  const { t, lang, locale, obs: fmtObs } = useFmt();
  const app = useApp();
  const catalog = app.catalog as Catalog;
  const unit = model.meta?.unit ?? '';
  const ranked = useMemo(() => rankObservations([...model.observations.values()], catalog.areas), [model.observations, catalog.areas]);
  const top = ranked.slice(0, 10);
  const share = model.lens.aggregation === 'sum' && model.world?.value ? topShare(ranked, model.world.value, 5) : null;
  const max = Math.max(...top.map((r) => r.value as number), 0);
  return (
    <div className="overview" data-testid="overview">
      <Section title={lensTitle(t, model.lens, catalog, app.item)}>
        <p className="lead">{t(`lenses.${model.lens.id}.def`)}</p>
        {model.world && (
          <p className="world-figure"><span className="muted">{t('panel.world_value')} {model.world.periodLabel}</span>
            <strong>{fmtObs(model.world, unit)}</strong> <FlagBadge flag={model.world.flag} catalog={catalog} /></p>
        )}
        {share !== null && <p className="muted">{t('panel.top5_share', { v: formatPercent(share, locale), period: model.periodKey })}</p>}
      </Section>
      {top.length > 0 && model.view === 'value' && (
        <Section title={`${t('panel.top_countries')} · ${model.periodKey}`}>
          <ol className="hbars" aria-label={`${t('panel.top_countries')} ${lensTitle(t, model.lens, catalog, app.item)} ${model.periodKey}`}>
            {top.map((r) => (
              <li key={r.area}>
                <button className="hbar-label link" onClick={() => app.select(r.area)}>{areaName(catalog, r.area, lang)}</button>
                <span className="hbar-track" aria-hidden="true"><span className="hbar" style={{ width: `${max > 0 ? Math.max(1, ((r.value as number) / max) * 100) : 0}%` }} /></span>
                <span className="hbar-value">{formatCompact(scaled(r.value as number, unit), locale)}</span>
              </li>
            ))}
          </ol>
          <button className="link" onClick={() => useApp.setState({ panel: 'rankings' })}><Icon name="ranking" size={14} /> {t('nav.rankings')} ({ranked.length})</button>
        </Section>
      )}
      <Section title={t('advisers.title')}>
        <p className="muted">{t('advisers.intro')}</p>
        <div className="cta-row">
          <button className="btn" onClick={() => useApp.setState({ panel: 'advisers' })}><Icon name="adviser" />{t('nav.advisers')}</button>
          <button className="btn" onClick={() => useApp.setState({ panel: 'stories' })}><Icon name="story" />{t('nav.stories')}</button>
          <button className="btn" onClick={onAlmanac}><Icon name="almanac" />{t('nav.almanac')}</button>
        </div>
        <p className="muted small">{t('map.click_hint')}</p>
      </Section>
    </div>
  );
}
