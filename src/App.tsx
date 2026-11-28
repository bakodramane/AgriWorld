import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Almanac } from './components/Almanac';
import { SettingsDialog, ShareDialog } from './components/Dialogs';
import { LensDock } from './components/LensDock';
import { Legend } from './components/Legend';
import { SidePanel } from './components/SidePanel';
import { Timeline } from './components/Timeline';
import { TopBar } from './components/TopBar';
import { useMapModel } from './hooks/useMapModel';
import i18n, { LANGUAGES } from './i18n';
import { WorldMap } from './maps/WorldMap';
import { loadCatalog } from './services/data';
import { resolvedTheme, useApp } from './stores/appStore';
import { queryToState, stateToQuery } from './utils/url';

function Shell() {
  const model = useMapModel();
  const { t } = useTranslation();
  const [dialog, setDialog] = useState<'share' | 'settings' | 'almanac' | null>(null);
  const app = useApp();

  // URL synchronisation (shareable state)
  useEffect(() => {
    const q = stateToQuery(app);
    if (`?${q}` !== window.location.search) window.history.replaceState(null, '', `${window.location.pathname}?${q}`);
  }, [app]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '?') setDialog('almanac');
      if (e.key === 'Escape' && !dialog) {
        if (useApp.getState().story) useApp.setState({ story: null });
        else if (useApp.getState().selected !== null) useApp.getState().select(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [dialog]);

  const periodLabel = model.periodKey ?? '…';
  return (
    <div className={`app ${app.lowBandwidth ? 'low-bw' : ''}`}>
      <a href="#info-panel" className="skip">{t('app.skip_to_panel')}</a>
      <TopBar periodLabel={periodLabel} onAction={setDialog} />
      <main className="stage">
        <WorldMap model={model} />
        <LensDock />
        <Legend model={model} />
        <Timeline model={model} />
        <SidePanel model={model} onAlmanac={() => setDialog('almanac')} />
        {model.status === 'error' && (
          <div className="map-error panel" role="alert">
            <p>{t('app.error_body')}</p>
            <button className="btn" onClick={model.retry}>{t('app.retry')}</button>
          </div>
        )}
        <p className="geo-disclaimer">{t('map.boundaries_disclaimer')}</p>
      </main>
      {dialog === 'share' && <ShareDialog model={model} onClose={() => setDialog(null)} />}
      {dialog === 'settings' && <SettingsDialog onClose={() => setDialog(null)} />}
      {dialog === 'almanac' && <Almanac model={model} onClose={() => setDialog(null)} />}
    </div>
  );
}

export default function App() {
  const catalog = useApp((s) => s.catalog);
  const lang = useApp((s) => s.lang);
  const theme = useApp((s) => s.theme);
  const [error, setError] = useState<Error | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { t } = useTranslation();

  useEffect(() => {
    loadCatalog().then((c) => {
      useApp.getState().setCatalog(c);
      const fromUrl = queryToState(window.location.search, c);
      useApp.setState(fromUrl);
    }, setError);
  }, [attempt]);

  useEffect(() => {
    void i18n.changeLanguage(lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = LANGUAGES[lang].dir;
  }, [lang]);

  useEffect(() => {
    const apply = () => {
      if (theme === 'system') document.documentElement.removeAttribute('data-theme');
      else document.documentElement.setAttribute('data-theme', theme);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolvedTheme(theme) === 'dark' ? '#0b1116' : '#f4efe3');
    };
    apply();
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onChange = () => useApp.setState({ theme: useApp.getState().theme }); // re-render palette consumers
    mq?.addEventListener?.('change', onChange);
    return () => mq?.removeEventListener?.('change', onChange);
  }, [theme]);

  if (error) {
    return (
      <div className="splash" role="alert">
        <h1>{t('app.error_title')}</h1>
        <p>{t('app.error_body')}</p>
        <button className="btn primary" onClick={() => { setError(null); setAttempt((a) => a + 1); }}>{t('app.retry')}</button>
      </div>
    );
  }
  if (!catalog) return <div className="splash" aria-busy="true"><p>{t('app.loading')}</p></div>;
  return <Shell />;
}
