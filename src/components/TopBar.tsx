import { useApp } from '../stores/appStore';
import type { Catalog } from '../types/catalog';
import { Icon } from './Icon';
import { Search } from './Search';
import { useFmt } from './ui';

const HEADLINE_LENS: Record<string, [string, string, string | null]> = {
  'QCL.1717.5510': ['crops', 'crop_production', '1717'],
  'RL.6610.5110': ['land', 'agri_land', null],
  'RL.6646.5110': ['land', 'forest_land', null],
  'FS.210041.6121': ['food_security', 'pou', null],
  'FS.210011.6132': ['food_security', 'undernourished_number', null],
  'GT.6518.723113': ['climate', 'afs_emissions', null],
  'QCL.866.5111': ['livestock', 'livestock_stocks', '866'],
};
const HEADLINE_ICON: Record<string, string> = {
  'QCL.1717.5510': 'wheat', 'RL.6610.5110': 'farm', 'RL.6646.5110': 'forest', 'FS.210041.6121': 'bowl', 'FS.210011.6132': 'bowl',
  'GT.6518.723113': 'leaf', 'OA.3010.511': 'adviser', 'QCL.866.5111': 'cattle',
};
const SHOWN = ['QCL.1717.5510', 'RL.6610.5110', 'FS.210041.6121', 'GT.6518.723113', 'QCL.866.5111'];

export function TopBar({ periodLabel, onAction }: { periodLabel: string; onAction: (a: 'share' | 'settings' | 'almanac') => void }) {
  const { t, value } = useFmt();
  const catalog = useApp((s) => s.catalog) as Catalog;
  const panel = useApp((s) => s.panel);
  const go = (sid: string) => {
    const target = HEADLINE_LENS[sid];
    if (!target) return;
    useApp.setState({ moduleId: target[0], periodKey: null, view: 'value' });
    useApp.getState().setLens(target[1], target[2]);
  };
  const setPanel = (p: typeof panel) => useApp.setState({ panel: panel === p ? 'overview' : p, sheetOpen: true });
  return (
    <header className="topbar">
      <div className="brand" title={t('app.tagline')}>
        <svg className="brand-emblem" viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="var(--accent)" />
          <path d="M16 6v20M16 11c-3-1-5-3-5-6 3 0 5 3 5 6zm0 0c3-1 5-3 5-6-3 0-5 3-5 6zm0 6c-3-1-6-3-6-6 3 0 6 3 6 6zm0 0c3-1 6-3 6-6-3 0-6 3-6 6zm0 6c-3-1-6-3-6-6 3 0 6 3 6 6zm0 0c3-1 6-3 6-6-3 0-6 3-6 6z" fill="none" stroke="var(--accent-ink)" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
        <span className="brand-text">AgriWorld</span>
        <span className="brand-badge">{t('app.disclaimer_short')}</span>
      </div>
      <ul className="yields" aria-label={t('modules.overview.title')}>
        {catalog.headlines.filter((h) => SHOWN.includes(h.series)).map((h) => (
          <li key={h.series}>
            <button className="yield" onClick={() => go(h.series)} title={`${t(`headline.${h.series}`)} · ${t('panel.world_value')} · ${h.period} · FAOSTAT ${catalog.series[h.series]?.domain}${h.flag ? ` · ${t('panel.flag')} ${h.flag}` : ''}`}>
              <Icon name={HEADLINE_ICON[h.series] ?? 'globe'} size={16} />
              <span className="yield-val">{value(h.value, h.unit)}</span>
              <span className="yield-lbl">{t(`headline.${h.series}`)} <span className="yield-per">{h.period}</span></span>
            </button>
          </li>
        ))}
      </ul>
      <div className="spacer" />
      <Search />
      <div className="turn" aria-live="polite" title={t('legend.period')}><span className="turn-lbl">{t('time.turn')}</span> <strong data-testid="turn">{periodLabel}</strong></div>
      <nav className="tb-buttons" aria-label="Tools">
        <button className={`btn ${panel === 'compare' ? 'on' : ''}`} onClick={() => setPanel('compare')} aria-pressed={panel === 'compare'}><Icon name="compare" /><span>{t('nav.compare')}</span></button>
        <button className={`btn ${panel === 'rankings' ? 'on' : ''}`} onClick={() => setPanel('rankings')} aria-pressed={panel === 'rankings'}><Icon name="ranking" /><span>{t('nav.rankings')}</span></button>
        <button className={`btn ${panel === 'advisers' ? 'on' : ''}`} onClick={() => setPanel('advisers')} aria-pressed={panel === 'advisers'}><Icon name="adviser" /><span>{t('nav.advisers')}</span></button>
        <button className={`btn ${panel === 'stories' ? 'on' : ''}`} onClick={() => setPanel('stories')} aria-pressed={panel === 'stories'}><Icon name="story" /><span>{t('nav.stories')}</span></button>
        <button className="btn" onClick={() => onAction('almanac')}><Icon name="almanac" /><span>{t('nav.almanac')}</span></button>
        <button className="btn btn-icon" onClick={() => onAction('share')} aria-label={t('nav.share')} title={t('nav.share')}><Icon name="share" /></button>
        <button className="btn btn-icon" onClick={() => onAction('settings')} aria-label={t('nav.settings')} title={t('nav.settings')}><Icon name="settings" /></button>
      </nav>
    </header>
  );
}
