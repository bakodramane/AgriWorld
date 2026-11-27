import { useEffect, useState } from 'react';
import { QUESTIONS, type AdviserCtx, type Question } from '../features/advisers';
import { STORIES, type Story } from '../features/stories';
import { useApp, type AppState } from '../stores/appStore';
import type { Catalog } from '../types/catalog';
import { Icon } from './Icon';
import { announce, Section, useFmt } from './ui';

function configure(cfg: Partial<AppState> & { lens?: string; item?: string | null }) {
  const { lens, item, ...rest } = cfg;
  useApp.setState({ ...rest, playing: false });
  if (lens) useApp.getState().setLens(lens, item ?? null);
}

function useCtx(): AdviserCtx {
  const { t, lang, locale } = useFmt();
  const state = useApp();
  return { catalog: state.catalog as Catalog, t, lang, locale, state };
}

const ADVISERS: Question['adviser'][] = ['crop', 'livestock', 'food', 'trade', 'sustainability', 'statistics'];

export function Advisers() {
  const { t } = useFmt();
  const ctx = useCtx();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const ask = async (q: Question) => {
    setBusy(q.id);
    if (q.id === 'country_profile' && ctx.state.selected !== null) useApp.setState({ panel: 'profile' });
    else configure(q.configure);
    try {
      const a = await q.answer({ ...ctx, state: useApp.getState() });
      setAnswers((s) => ({ ...s, [q.id]: a }));
      announce(a);
    } catch {
      setAnswers((s) => ({ ...s, [q.id]: t('advisers.a.no_data') }));
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="advisers" data-testid="advisers">
      <p className="muted">{t('advisers.intro')}</p>
      {ADVISERS.map((adv) => (
        <Section key={adv} title={t(`advisers.${adv}`)}>
          <ul className="questions">
            {QUESTIONS.filter((q) => q.adviser === adv).map((q) => (
              <li key={q.id}>
                <button className="question" onClick={() => ask(q)} aria-busy={busy === q.id} data-testid={`q-${q.id}`}>
                  <Icon name={q.icon} size={18} /> <span>{t(`advisers.q.${q.id}`)}</span>
                </button>
                {answers[q.id] && (
                  <div className="answer" role="status">
                    <p>{answers[q.id]}</p>
                    <p className="muted small">{t('advisers.computed_note')}{q.sources.length ? ` FAOSTAT: ${q.sources.join(', ')}.` : ''}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Section>
      ))}
    </div>
  );
}

export function Stories() {
  const { t } = useFmt();
  const ctx = useCtx();
  const story = useApp((s) => s.story);
  const [loaded, setLoaded] = useState<{ key: string; vars?: Record<string, string>; error?: boolean } | null>(null);
  const active: Story | undefined = STORIES.find((s) => s.id === story?.id);
  const step = active ? Math.min(story?.step ?? 0, active.steps.length - 1) : 0;
  const varsKey = `${active?.id}:${ctx.lang}`;
  const vars = loaded?.key === varsKey ? loaded.vars ?? null : null;
  const error = loaded?.key === varsKey && !!loaded.error;

  useEffect(() => {
    if (!active) return;
    let alive = true;
    active.vars(ctx).then((v) => alive && setLoaded({ key: varsKey, vars: v }), () => alive && setLoaded({ key: varsKey, error: true }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [varsKey]);

  useEffect(() => {
    if (active) configure(active.steps[step].configure);
  }, [active, step]);

  if (!active) {
    return (
      <div className="stories" data-testid="stories">
        <p className="muted">{t('stories.intro')}</p>
        <ul className="story-list">
          {STORIES.map((s) => (
            <li key={s.id}>
              <button className="story-card" onClick={() => useApp.setState({ story: { id: s.id, step: 0 } })} data-testid={`story-${s.id}`}>
                <Icon name={s.icon} size={26} />
                <span><strong>{t(`stories.${s.id}.title`)}</strong><span className="muted">{t(`stories.${s.id}.question`)}</span></span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  const go = (n: number) => useApp.setState({ story: { id: active.id, step: n } });
  return (
    <article className="story" data-testid="story-active" aria-live="polite">
      <header>
        <h2>{t(`stories.${active.id}.title`)}</h2>
        <p className="muted">{t(`stories.${active.id}.question`)}</p>
        <p className="small">{t('stories.step_of', { n: step + 1, total: active.steps.length })}</p>
      </header>
      {error && <p className="note">{t('app.error_body')}</p>}
      <p className="story-text">{vars ? t(active.steps[step].text, vars) : t('panel.loading')}</p>
      <div className="story-nav">
        <button className="btn" onClick={() => go(step - 1)} disabled={step === 0}><Icon name="prev" />{t('stories.prev')}</button>
        {step < active.steps.length - 1
          ? <button className="btn primary" onClick={() => go(step + 1)}>{t('stories.next')}<Icon name="next" /></button>
          : <button className="btn" onClick={() => useApp.setState({ story: null })}>{t('stories.exit')}</button>}
      </div>
      <aside className="story-note"><strong>{t('stories.qualification')}.</strong> {t(`stories.${active.id}.note`)}</aside>
      <button className="link" onClick={() => useApp.setState({ story: null })}>{t('stories.exit')}</button>
    </article>
  );
}
