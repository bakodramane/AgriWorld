import { useApp } from '../stores/appStore';
import type { Catalog } from '../types/catalog';
import { Icon } from './Icon';
import { useFmt } from './ui';

export function LensDock() {
  const { t } = useFmt();
  const { catalog, moduleId, lensId, item, setModule, setLens } = useApp();
  const cat = catalog as Catalog;
  const mod = cat.modules.find((m) => m.id === moduleId) ?? cat.modules[0];
  const lens = cat.lenses[lensId];
  const set = lens.kind === 'commodity' && lens.commodity_set ? cat.commodity_sets[lens.commodity_set] : null;
  const currentItem = item && lens.series_by_item?.[item] ? item : lens.default_item;
  return (
    <aside className="dock panel" aria-label={t('nav.modules')}>
      <div className="module-rail" role="tablist" aria-label={t('nav.modules')}>
        {cat.modules.map((m) => (
          <button key={m.id} role="tab" aria-selected={m.id === mod.id} className={`module-tab ${m.id === mod.id ? 'on' : ''}`}
            onClick={() => setModule(m.id)} title={t(`modules.${m.id}.title`)} data-testid={`module-${m.id}`}>
            <Icon name={m.icon} size={20} />
            <span className="module-tab-label">{t(`modules.${m.id}.title`)}</span>
          </button>
        ))}
      </div>
      <div className="lens-list" role="tabpanel">
        <h2 className="dock-title">{t(`modules.${mod.id}.title`)}</h2>
        <p className="dock-desc">{t(`modules.${mod.id}.desc`)}</p>
        <div className="lens-buttons" role="radiogroup" aria-label={t('nav.lenses')}>
          {mod.lenses.map((id) => (
            <button key={id} role="radio" aria-checked={id === lensId} className={`lens-btn ${id === lensId ? 'on' : ''}`} onClick={() => setLens(id)} data-testid={`lens-${id}`}>
              {t(`lenses.${id}.title`)}
            </button>
          ))}
        </div>
        {set && (
          <>
            <h3 className="dock-sub">{t('nav.commodity')}</h3>
            <div className="commodity-grid" role="radiogroup" aria-label={t('nav.commodity')}>
              {set.filter((c) => lens.series_by_item?.[c.item]).map((c) => (
                <button key={c.item} role="radio" aria-checked={c.item === currentItem} className={`commodity ${c.item === currentItem ? 'on' : ''}`}
                  onClick={() => setLens(lensId, c.item)} title={t(`commodities.${c.key}`)} data-testid={`commodity-${c.key}`}>
                  <Icon name={c.icon} size={22} />
                  <span>{t(`commodities.${c.key}`)}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
