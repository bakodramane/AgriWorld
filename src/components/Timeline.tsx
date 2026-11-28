import { useEffect, useMemo } from 'react';
import type { MapModel } from '../hooks/useMapModel';
import { useApp } from '../stores/appStore';
import { Icon } from './Icon';
import { announce, useFmt } from './ui';

export function Timeline({ model }: { model: MapModel }) {
  const { t } = useFmt();
  const { playing, speed, timeMode, view, basePeriodKey, lowBandwidth, set } = useApp();
  const periods = useMemo(() => model.series?.periods ?? [], [model.series]);
  const idx = model.periodIndex;
  const census = model.meta?.period_type === 'census';
  const go = (i: number) => {
    const k = periods[Math.max(0, Math.min(periods.length - 1, i))];
    if (k) {
      set({ periodKey: k });
      announce(k);
    }
  };

  const startStop = () => {
    if (!playing && idx >= periods.length - 1) set({ periodKey: periods[0], playing: true });
    else set({ playing: !playing });
  };

  useEffect(() => {
    if (!playing || periods.length < 2) return;
    const reduce = lowBandwidth || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const ms = reduce ? 1500 : 1000 / speed;
    const h = window.setInterval(() => {
      const st = useApp.getState();
      const cur = periods.indexOf(st.periodKey ?? periods[periods.length - 1]);
      if (cur >= periods.length - 1) st.set({ playing: false });
      else st.set({ periodKey: periods[cur + 1] });
    }, ms);
    return () => window.clearInterval(h);
  }, [playing, speed, periods, lowBandwidth]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement)?.closest?.('.map')) return;
      if (e.key === ' ' && !census) { e.preventDefault(); startStop(); }
      if (e.key === '[' || e.key === ',') go(idx - 1);
      if (e.key === ']' || e.key === '.') go(idx + 1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });


  return (
    <section className="timeline panel" aria-label={t('time.slider')} data-testid="timeline">
      {!census && (
        <button className="icon-btn play" onClick={startStop} aria-label={playing ? t('time.pause') : t('time.play')} data-testid="play">
          <Icon name={playing ? 'pause' : 'play'} />
        </button>
      )}
      <button className="icon-btn" onClick={() => go(idx - 1)} disabled={idx <= 0} aria-label={t('time.prev')}><Icon name="prev" /></button>
      {census ? (
        <label className="tl-census">{t('time.census_rounds')}
          <select value={periods[idx] ?? ''} onChange={(e) => go(periods.indexOf(e.target.value))}>
            {periods.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
      ) : (
        <div className="tl-track">
          <input type="range" min={0} max={Math.max(0, periods.length - 1)} value={idx} onChange={(e) => go(Number(e.target.value))}
            aria-label={t('time.slider')} aria-valuetext={periods[idx]} data-testid="year-slider" />
          <div className="tl-ends" aria-hidden="true"><span>{periods[0]}</span><strong>{periods[idx]}</strong><span>{periods[periods.length - 1]}</span></div>
        </div>
      )}
      <button className="icon-btn" onClick={() => go(idx + 1)} disabled={idx >= periods.length - 1} aria-label={t('time.next')}><Icon name="next" /></button>
      <div className="tl-options">
        {!census && (
          <label className="tl-speed">{t('time.speed')}
            <select value={speed} onChange={(e) => set({ speed: Number(e.target.value) })}>
              <option value={1}>1×</option><option value={2}>2×</option><option value={4}>4×</option>
            </select>
          </label>
        )}
        <div className="seg" role="radiogroup" aria-label={t('time.mode_label')}>
          <button role="radio" aria-checked={timeMode === 'common'} className={timeMode === 'common' ? 'on' : ''} onClick={() => set({ timeMode: 'common' })}>{t('time.common')}</button>
          <button role="radio" aria-checked={timeMode === 'latest'} className={timeMode === 'latest' ? 'on' : ''} onClick={() => set({ timeMode: 'latest', view: 'value' })}>{t('time.latest')}</button>
        </div>
        {timeMode === 'common' && periods.length > 1 && (
          <label className="tl-change">
            <input type="checkbox" checked={view === 'change'} onChange={(e) => set({ view: e.target.checked ? 'change' : 'value', basePeriodKey: basePeriodKey && periods.includes(basePeriodKey) ? basePeriodKey : periods[0] })} />
            {t('time.change')}
            {view === 'change' && (
              <select aria-label={t('time.base')} value={basePeriodKey ?? periods[0]} onChange={(e) => set({ basePeriodKey: e.target.value })}>
                {periods.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            )}
          </label>
        )}
      </div>
    </section>
  );
}
