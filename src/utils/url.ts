// Shareable map state: every view is encoded in the query string (no server routing required).
import type { AppState, PanelId } from '../stores/appStore';

const PANELS: PanelId[] = ['overview', 'profile', 'compare', 'rankings', 'advisers', 'stories'];
const SAFE = /^[A-Za-z0-9_.\-@]{1,64}$/;

export function stateToQuery(s: AppState): string {
  const q = new URLSearchParams();
  q.set('m', s.moduleId);
  q.set('l', s.lensId);
  if (s.item) q.set('i', s.item);
  if (s.periodKey) q.set('p', s.periodKey);
  if (s.timeMode === 'latest') q.set('t', 'latest');
  if (s.view === 'change' && s.basePeriodKey) {
    q.set('v', 'change');
    q.set('b', s.basePeriodKey);
  }
  if (s.selected !== null) q.set('a', String(s.selected));
  if (s.compare.length) q.set('c', s.compare.join(','));
  if (s.panel && s.panel !== 'overview' && s.panel !== 'profile') q.set('panel', s.panel);
  if (s.story) q.set('story', `${s.story.id}:${s.story.step}`);
  if (s.globe) q.set('globe', '1');
  q.set('lang', s.lang);
  return q.toString();
}

/** Parse and validate a query string. Unknown or malformed values are ignored, never trusted. */
export function queryToState(search: string, catalog: AppState['catalog']): Partial<AppState> {
  const q = new URLSearchParams(search);
  const out: Partial<AppState> = {};
  const get = (k: string) => {
    const v = q.get(k);
    return v && SAFE.test(v) ? v : null;
  };
  const m = get('m');
  if (m && catalog?.modules.some((x) => x.id === m)) out.moduleId = m;
  const l = get('l');
  if (l && catalog?.lenses[l]) out.lensId = l;
  const i = get('i');
  if (i && /^\d+$/.test(i)) out.item = i;
  const p = q.get('p');
  if (p && /^[0-9A-Z \-/]{4,12}$/.test(p)) out.periodKey = p;
  if (get('t') === 'latest') out.timeMode = 'latest';
  const b = q.get('b');
  if (get('v') === 'change' && b && /^[0-9A-Z \-/]{4,12}$/.test(b)) {
    out.view = 'change';
    out.basePeriodKey = b;
  }
  const a = get('a');
  if (a && /^\d+$/.test(a) && catalog?.areas[a]) {
    out.selected = Number(a);
    out.panel = 'profile';
  }
  const c = q.get('c');
  if (c && /^[\d,]{1,40}$/.test(c)) out.compare = c.split(',').filter((x) => catalog?.areas[x]).map(Number).slice(0, 5);
  const panel = get('panel') as PanelId;
  if (panel && PANELS.includes(panel)) out.panel = panel;
  const story = q.get('story');
  if (story && /^[a-z_]+:\d{1,2}$/.test(story)) {
    const [id, step] = story.split(':');
    out.story = { id, step: Number(step) };
    out.panel = 'stories';
  }
  if (get('globe') === '1') out.globe = true;
  const lang = get('lang');
  if (lang === 'en' || lang === 'fr') out.lang = lang;
  return out;
}
