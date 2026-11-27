import { getMap } from '../maps/WorldMap';
import type { MapModel } from '../hooks/useMapModel';
import { resolvedTheme, useApp } from '../stores/appStore';
import type { Catalog } from '../types/catalog';
import { composeMapPng, download, downloadDataUrl, observationsCsv, slug, sourceCitation } from '../utils/export';
import { formatCompact, scaled } from '../utils/format';
import { areaName, lensTitle } from '../utils/labels';
import { PALETTE } from '../utils/palette';
import { exportLabels } from './CountryProfile';
import { Icon } from './Icon';
import { Modal, toast, useFmt } from './ui';

export function ShareDialog({ model, onClose }: { model: MapModel; onClose: () => void }) {
  const { t, locale, unitText } = useFmt();
  const app = useApp();
  const catalog = app.catalog as Catalog;
  const title = lensTitle(t, model.lens, catalog, app.item);
  const unit = model.meta?.unit ?? '';
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast(t('share.copied'));
    } catch {
      window.prompt(t('share.copy_link'), window.location.href);
    }
  };
  const csv = () => {
    const meta = { indicator: title, unit, period: model.periodKey ?? '', meta: model.meta, catalog, labels: exportLabels(t),
      notes: model.mixed.mixed ? [t('legend.latest_note', { from: model.mixed.periods[0], to: model.mixed.periods.at(-1) })] : [] };
    download(`agriworld-${slug(title)}-${model.periodKey}.csv`, observationsCsv([...model.observations.values()], meta, (c) => areaName(catalog, c, 'en')));
    toast(t('share.exported'));
  };
  const png = () => {
    const map = getMap();
    if (!map) return;
    const theme = resolvedTheme(app.theme);
    const p = PALETTE[theme];
    const legend = model.classes.map((c) => ({ color: c.color, label: c.from === null ? `< ${formatCompact(scaled(c.to ?? 0, unit), locale)}` : `≥ ${formatCompact(scaled(c.from, unit), locale)}` }));
    legend.push({ color: p.land, label: t('map.no_data') });
    const url = composeMapPng(map.getCanvas(), title, `${unitText(unit)} · ${model.periodKey}${model.view === 'change' ? ` · ${t('legend.change_title', { base: model.series?.periods[model.baseIndex ?? 0] })}` : ''}`, legend,
      [sourceCitation(model.meta, catalog), 'Boundaries: Natural Earth (public domain). Boundaries do not imply endorsement by the UN or FAO.', t('export.disclaimer')],
      { bg: theme === 'dark' ? '#111920' : '#fbf8f0', ink: theme === 'dark' ? '#efe8d6' : '#22261f', muted: theme === 'dark' ? '#a9a18b' : '#5f6458' });
    downloadDataUrl(`agriworld-map-${slug(title)}-${model.periodKey}.png`, url);
    toast(t('share.exported'));
  };
  return (
    <Modal title={t('share.title')} onClose={onClose}>
      <div className="dialog-actions">
        <button className="btn" onClick={copy}><Icon name="link" />{t('share.copy_link')}</button>
        <button className="btn" onClick={png} data-testid="export-png"><Icon name="download" />{t('share.map_png')}</button>
        <button className="btn" onClick={csv} data-testid="export-csv"><Icon name="download" />{t('share.csv')}</button>
      </div>
      <p className="muted small">{sourceCitation(model.meta, catalog)}</p>
    </Modal>
  );
}

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { t } = useFmt();
  const { lang, theme, lowBandwidth, atlasTexture, globe, symbols, set } = useApp();
  return (
    <Modal title={t('settings.title')} onClose={onClose}>
      <form className="settings" onSubmit={(e) => e.preventDefault()}>
        <fieldset><legend>{t('settings.language')}</legend>
          <div className="seg">
            <button type="button" className={lang === 'en' ? 'on' : ''} aria-pressed={lang === 'en'} onClick={() => set({ lang: 'en' })} lang="en">English</button>
            <button type="button" className={lang === 'fr' ? 'on' : ''} aria-pressed={lang === 'fr'} onClick={() => set({ lang: 'fr' })} lang="fr" data-testid="lang-fr">Français</button>
          </div>
        </fieldset>
        <fieldset><legend>{t('settings.theme')}</legend>
          <div className="seg">
            {(['system', 'light', 'dark'] as const).map((k) => <button type="button" key={k} className={theme === k ? 'on' : ''} aria-pressed={theme === k} onClick={() => set({ theme: k })}>{t(`settings.theme_${k}`)}</button>)}
          </div>
        </fieldset>
        <label className="check"><input type="checkbox" checked={lowBandwidth} onChange={(e) => set({ lowBandwidth: e.target.checked })} />{t('settings.low_bandwidth')}</label>
        <p className="muted small">{t('settings.low_bandwidth_desc')}</p>
        <label className="check"><input type="checkbox" checked={symbols} onChange={(e) => set({ symbols: e.target.checked })} />{t('map.symbols')}</label>
        <label className="check"><input type="checkbox" checked={atlasTexture} onChange={(e) => set({ atlasTexture: e.target.checked })} />{t('settings.texture')}</label>
        <label className="check"><input type="checkbox" checked={globe} onChange={(e) => set({ globe: e.target.checked })} disabled={lowBandwidth} />{t('settings.globe')}</label>
      </form>
    </Modal>
  );
}
