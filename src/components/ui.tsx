import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { numberLocale } from '../i18n';
import type { Catalog, Observation } from '../types/catalog';
import { displayUnit, formatCompact, formatFull, scaled } from '../utils/format';
import { Icon } from './Icon';

/** Formatting bound to the current language. */
export function useFmt() {
  const { t, i18n } = useTranslation();
  const locale = numberLocale(i18n.language);
  const unitText = (unit: string) => t(`units.${displayUnit(unit).unitKey}`, { defaultValue: unit });
  const value = (v: number | null | undefined, unit: string, full = false) => {
    if (v === null || v === undefined) return '—';
    const s = scaled(v, unit);
    const u = unitText(unit);
    const n = full ? formatFull(s, locale) : formatCompact(s, locale);
    return u === '%' ? `${n} %`.replace(' %', locale.startsWith('fr') ? ' %' : '%') : `${n}${u ? ` ${u}` : ''}`;
  };
  const obs = (o: Observation | null | undefined, unit: string) => {
    if (!o) return '—';
    if (o.censored) return `${o.censored.replace('.', locale.startsWith('fr') ? ',' : '.')} ${unitText(unit)}`.trim();
    if (o.value === null) return t(`status.missing`);
    return value(o.value, unit);
  };
  return { t, lang: i18n.language, locale, value, obs, unitText };
}

let announceTimer: number | undefined;
export function announce(message: string) {
  const el = document.getElementById('announce');
  if (!el) return;
  el.textContent = '';
  window.clearTimeout(announceTimer);
  announceTimer = window.setTimeout(() => (el.textContent = message), 60);
}

export function toast(message: string) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  window.setTimeout(() => (el.hidden = true), 2600);
  announce(message);
}

export function FlagBadge({ flag, catalog }: { flag: string | null | undefined; catalog: Catalog }) {
  const { t, i18n } = useTranslation();
  if (!flag) return null;
  const f = catalog.flags[flag];
  const desc = f ? (i18n.language === 'fr' && f.fr ? f.fr : f.en) : flag;
  return (
    <abbr className={`flag flag-${f?.status ?? 'unknown'}`} title={`${t('panel.flag')} ${flag}: ${desc}`} aria-label={`${t('panel.flag')} ${flag}: ${desc}`}>
      {flag}
    </abbr>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && ref.current) {
        const items = ref.current.querySelectorAll<HTMLElement>('button, a[href], input, select, [tabindex]:not([tabindex="-1"])');
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
        else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus();
    };
  }, [onClose]);
  return (
    <div className="modal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal-card panel ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <header className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label={t('nav.close')}><Icon name="close" /></button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Section({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="section">
      <header className="section-head"><h3>{title}</h3>{actions}</header>
      {children}
    </section>
  );
}

export function exportLabels(t: (k: string) => string) {
  return {
    indicator: t('export.indicator'), unit: t('export.unit'), period: t('export.period'), source: t('export.source'),
    retrieved: t('export.retrieved'), flagsNote: t('export.flags_note'), disclaimer: t('export.disclaimer'),
  };
}
