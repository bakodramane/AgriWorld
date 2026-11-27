import { useState } from 'react';
import type { MapModel } from '../hooks/useMapModel';
import { useApp } from '../stores/appStore';
import type { Catalog } from '../types/catalog';
import { sourceCitation } from '../utils/export';
import { formatDate } from '../utils/format';
import { lensTitle, localised } from '../utils/labels';
import { Modal, useFmt } from './ui';

const PAGES = ['indicator', 'about', 'methodology', 'flags', 'sources', 'geography', 'release', 'keyboard'] as const;

export function Almanac({ model, onClose, initial }: { model: MapModel; onClose: () => void; initial?: string | null }) {
  const { t, lang, locale } = useFmt();
  const app = useApp();
  const catalog = app.catalog as Catalog;
  const [page, setPage] = useState<(typeof PAGES)[number]>((PAGES as readonly string[]).includes(initial ?? '') ? (initial as (typeof PAGES)[number]) : 'indicator');
  const m = model.meta;
  return (
    <Modal title={t('almanac.title')} onClose={onClose} wide>
      <div className="almanac">
        <nav aria-label={t('almanac.nav')} className="almanac-nav">
          {PAGES.map((p) => <button key={p} className={page === p ? 'on' : ''} aria-current={page === p ? 'page' : undefined} onClick={() => setPage(p)}>{t(`almanac.${p}`)}</button>)}
        </nav>
        <article className="almanac-body">
          {page === 'indicator' && m && (
            <>
              <h3>{lensTitle(t, model.lens, catalog, app.item)}</h3>
              <p>{t(`lenses.${model.lens.id}.def`)}</p>
              <dl className="kv">
                <dt>{t('almanac.domain')}</dt><dd>{m.domain} — {m.domain_name}</dd>
                <dt>{t('almanac.codes')}</dt><dd>item {m.item_code} ({localised(m.item, lang)}) · element {m.element_code} ({localised(m.element, lang)})</dd>
                <dt>{t('almanac.unit')}</dt><dd>{m.unit}</dd>
                <dt>{t('almanac.coverage')}</dt><dd>{t('almanac.coverage_value', { countries: m.n_countries, from: m.periods[0], to: m.periods[m.periods.length - 1] })}</dd>
                {m.formula && <><dt>{t('almanac.formula')}</dt><dd><code>{m.formula}</code></dd></>}
                {m.projection_note && <><dt>Note</dt><dd>{m.projection_note}</dd></>}
                <dt>{t('almanac.flags_used')}</dt><dd>{m.flags_used.map((f) => `${f} (${localised(catalog.flags[f], lang)})`).join('; ')}</dd>
                <dt>{t('panel.source')}</dt><dd>{sourceCitation(m, catalog)}</dd>
              </dl>
              {model.lens.note_key && <p className="note">{t(`almanac.${model.lens.note_key}`)}</p>}
              <p><a href={m.source_url} rel="noopener noreferrer" target="_blank">{t('almanac.open_source')}</a></p>
            </>
          )}
          {page === 'about' && <><h3>{t('almanac.about')}</h3><p>{t('almanac.about_body')}</p></>}
          {page === 'methodology' && (
            <><h3>{t('almanac.methodology')}</h3>
              <p>{t('almanac.method_missing')}</p><p>{t('almanac.method_periods')}</p><p>{t('almanac.method_derived')}</p>
              <p>{t('almanac.method_projections')}</p><p>{t('almanac.method_rankings')}</p>
              <p>{t('almanac.pou_vs_fies')}</p><p>{t('almanac.emissions_boundary')}</p></>
          )}
          {page === 'flags' && (
            <><h3>{t('almanac.flags')}</h3>
              <table className="tbl"><thead><tr><th scope="col">{t('panel.flag')}</th><th scope="col">{t('panel.definition')}</th><th scope="col">Status</th></tr></thead>
                <tbody>{Object.entries(catalog.flags).map(([k, f]) => <tr key={k}><th scope="row"><span className={`flag flag-${f.status}`}>{k}</span></th><td>{localised(f, lang)}</td><td>{t(`status.${f.status}`)}</td></tr>)}</tbody></table></>
          )}
          {page === 'sources' && (
            <><h3>{t('almanac.sources')}</h3><p>{t('almanac.sources_body')}</p><h4>{t('almanac.citation')}</h4><p><code>{sourceCitation(m, catalog)}</code></p>
              <p className="muted">{catalog.release.licence}</p></>
          )}
          {page === 'geography' && <><h3>{t('almanac.geography')}</h3><p>{t('map.boundaries_disclaimer')}</p><p className="muted">{catalog.release.boundaries}</p><p>{t('map.texture_note')}</p></>}
          {page === 'release' && (
            <><h3>{t('almanac.release')}</h3>
              <p>{formatDate(catalog.release.prepared_at, locale)} · pipeline {catalog.release.pipeline_version}</p>
              <table className="tbl"><thead><tr><th scope="col">{t('almanac.domain')}</th><th scope="col">FAOSTAT</th><th scope="col">{t('export.retrieved')}</th></tr></thead>
                <tbody>{Object.entries(catalog.release.datasets).map(([k, d]) => <tr key={k}><th scope="row">{k}</th><td>{d.name} ({formatDate(d.date_update, locale)})</td><td>{formatDate(d.downloaded_at, locale)}</td></tr>)}</tbody></table></>
          )}
          {page === 'keyboard' && (
            <><h3>{t('almanac.keyboard')}</h3>
              <dl className="kv">
                <dt><kbd>/</kbd> <kbd>Ctrl</kbd>+<kbd>K</kbd></dt><dd>{t('almanac.keys.search')}</dd>
                <dt><kbd>Space</kbd></dt><dd>{t('almanac.keys.play')}</dd>
                <dt><kbd>[</kbd> <kbd>]</kbd></dt><dd>{t('almanac.keys.prev_next')}</dd>
                <dt><kbd>Esc</kbd></dt><dd>{t('almanac.keys.panel')}</dd>
                <dt><kbd>?</kbd></dt><dd>{t('almanac.keys.help')}</dd>
                <dt><kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> <kbd>+</kbd> <kbd>−</kbd></dt><dd>{t('almanac.keys.map')}</dd>
              </dl></>
          )}
        </article>
      </div>
    </Modal>
  );
}
