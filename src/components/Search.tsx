import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../stores/appStore';
import type { Catalog } from '../types/catalog';
import { Icon } from './Icon';
import { useFmt } from './ui';

interface Result { kind: 'area' | 'lens' | 'commodity'; id: string; label: string; sub: string; icon: string }

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function Search() {
  const { t, lang } = useFmt();
  const catalog = useApp((s) => s.catalog) as Catalog;
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const index = useMemo<Result[]>(() => {
    const out: Result[] = [];
    for (const a of Object.values(catalog.areas)) {
      if (a.kind === 'group' && /excluding intra-trade/i.test(a.name_en)) continue;
      out.push({ kind: 'area', id: String(a.code), label: lang === 'fr' && a.name_fr ? a.name_fr : a.name_en, sub: a.kind === 'country' ? (a.iso3 ?? '') : t(`panel.${a.kind === 'historical' ? 'historical_entity' : a.kind === 'composite' ? 'composite_entity' : 'aggregate_entity'}`, { year: a.valid_until, note: '' }).split('.')[0], icon: a.kind === 'country' ? 'globe' : 'layers' });
    }
    for (const l of Object.values(catalog.lenses)) out.push({ kind: 'lens', id: l.id, label: t(`lenses.${l.id}.title`), sub: t(`modules.${l.modules[0]}.title`), icon: catalog.modules.find((m) => m.id === l.modules[0])?.icon ?? 'layers' });
    for (const [set, items] of Object.entries(catalog.commodity_sets)) {
      if (set === 'trade_items') continue;
      for (const c of items) out.push({ kind: 'commodity', id: `${set}:${c.item}`, label: t(`commodities.${c.key}`), sub: t(set.startsWith('livestock') ? 'modules.livestock.title' : 'modules.crops.title'), icon: c.icon });
    }
    return out;
  }, [catalog, lang, t]);

  const results = useMemo(() => {
    const n = norm(q.trim());
    if (!n) return [];
    return index
      .filter((r) => norm(r.label).includes(n) || r.sub.toLowerCase() === n)
      .sort((a, b) => Number(!norm(a.label).startsWith(n)) - Number(!norm(b.label).startsWith(n)) || (a.kind === 'area' ? -1 : 1))
      .slice(0, 10);
  }, [q, index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if ((e.key === '/' || (e.key === 'k' && (e.ctrlKey || e.metaKey))) && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        input.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const choose = (r: Result) => {
    const st = useApp.getState();
    if (r.kind === 'area') st.select(Number(r.id));
    if (r.kind === 'lens') {
      const lens = catalog.lenses[r.id];
      useApp.setState({ moduleId: lens.modules[0] });
      st.setLens(r.id);
    }
    if (r.kind === 'commodity') {
      const [set, item] = r.id.split(':');
      const lensId = set === 'crops' ? 'crop_production' : set === 'livestock_stocks' ? 'livestock_stocks' : 'livestock_production';
      useApp.setState({ moduleId: set === 'crops' ? 'crops' : 'livestock' });
      st.setLens(lensId, item);
    }
    setQ('');
    setOpen(false);
    input.current?.blur();
  };

  return (
    <div className="search" role="search">
      <Icon name="search" size={16} className="search-ic" />
      <input
        ref={input}
        type="search"
        value={q}
        placeholder={t('nav.search')}
        aria-label={t('nav.search')}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open && results.length > 0}
        aria-controls="search-results"
        aria-activedescendant={open && results[active] ? `sr-${active}` : undefined}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { setActive((a) => Math.min(a + 1, results.length - 1)); e.preventDefault(); }
          if (e.key === 'ArrowUp') { setActive((a) => Math.max(a - 1, 0)); e.preventDefault(); }
          if (e.key === 'Enter' && results[active]) choose(results[active]);
          if (e.key === 'Escape') { setQ(''); input.current?.blur(); }
        }}
      />
      <kbd className="search-kbd" aria-hidden="true">/</kbd>
      {open && q && (
        <ul id="search-results" className="search-results panel" role="listbox" aria-label={t('nav.search_short')}>
          {results.length === 0 && <li className="muted search-empty">{t('nav.no_results')}</li>}
          {results.map((r, i) => (
            <li key={`${r.kind}-${r.id}`} id={`sr-${i}`} role="option" aria-selected={i === active} className={i === active ? 'active' : ''}
              onMouseDown={(e) => { e.preventDefault(); choose(r); }} onMouseEnter={() => setActive(i)}>
              <Icon name={r.icon} size={16} />
              <span className="sr-label">{r.label}</span>
              <span className="sr-sub">{r.sub}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
