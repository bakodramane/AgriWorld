import { lazy, Suspense } from 'react';
import type { MapModel } from '../hooks/useMapModel';
import { useApp, type PanelId } from '../stores/appStore';
import { areaName } from '../utils/labels';
import type { Catalog } from '../types/catalog';
import { Advisers, Stories } from './Guides';
import { Icon } from './Icon';
import { Overview } from './Overview';
import { Rankings } from './Rankings';
import { useFmt } from './ui';

// Chart-heavy panels are loaded on demand so ECharts is not part of the initial download.
const CountryProfile = lazy(() => import('./CountryProfile').then((m) => ({ default: m.CountryProfile })));
const Compare = lazy(() => import('./Compare').then((m) => ({ default: m.Compare })));

const TABS: { id: Exclude<PanelId, null>; icon: string; key: string }[] = [
  { id: 'overview', icon: 'globe', key: 'nav.overview' },
  { id: 'profile', icon: 'farm', key: 'nav.profile' },
  { id: 'compare', icon: 'compare', key: 'nav.compare' },
  { id: 'rankings', icon: 'ranking', key: 'nav.rankings' },
  { id: 'advisers', icon: 'adviser', key: 'nav.advisers' },
  { id: 'stories', icon: 'story', key: 'nav.stories' },
];

export function SidePanel({ model, onAlmanac }: { model: MapModel; onAlmanac: () => void }) {
  const { t, lang } = useFmt();
  const { panel, selected, sheetOpen, catalog, set } = useApp();
  const current = panel ?? 'overview';
  return (
    <aside id="info-panel" className={`side panel ${sheetOpen ? 'sheet-open' : ''}`} aria-label={t('nav.open_panel')} tabIndex={-1}>
      <button className="sheet-handle" onClick={() => set({ sheetOpen: !sheetOpen })} aria-expanded={sheetOpen} aria-controls="panel-body">
        <span className="grip" aria-hidden="true" />
        <span>{current === 'profile' && selected !== null ? areaName(catalog as Catalog, selected, lang) : t(TABS.find((x) => x.id === current)?.key ?? 'nav.overview')}</span>
      </button>
      <div className="side-tabs" role="tablist" aria-label={t('nav.open_panel')}>
        {TABS.map((tab) => (
          <button key={tab.id} role="tab" aria-selected={current === tab.id} className={current === tab.id ? 'on' : ''}
            disabled={tab.id === 'profile' && selected === null}
            onClick={() => set({ panel: tab.id, sheetOpen: true })} title={t(tab.key)} data-testid={`tab-${tab.id}`}>
            <Icon name={tab.icon} size={17} /><span>{t(tab.key)}</span>
          </button>
        ))}
        {selected !== null && (
          <button className="icon-btn" onClick={() => useApp.getState().select(null)} aria-label={t('nav.close')} title={t('nav.close')}><Icon name="close" size={16} /></button>
        )}
      </div>
      <div className="side-body" id="panel-body" role="tabpanel">
        {current === 'overview' && <Overview model={model} onAlmanac={onAlmanac} />}
        <Suspense fallback={<p className="muted">{t('panel.loading')}</p>}>
          {current === 'profile' && (selected !== null ? <CountryProfile code={selected} model={model} /> : <p className="muted">{t('panel.select_country')}</p>)}
          {current === 'compare' && <Compare model={model} />}
        </Suspense>
        {current === 'rankings' && <Rankings model={model} />}
        {current === 'advisers' && <Advisers />}
        {current === 'stories' && <Stories />}
      </div>
    </aside>
  );
}
