import { AttributionControl, Map as MLMap, NavigationControl, setWorkerUrl, type GeoJSONSource, type MapMouseEvent } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { Feature, FeatureCollection, Geometry, Point } from 'geojson';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { iconImage } from '../components/Icon';
import type { MapModel } from '../hooks/useMapModel';
import { numberLocale } from '../i18n';
import { loadGeometry, type MapProps } from '../services/data';
import { resolvedTheme, useApp } from '../stores/appStore';
import type { Catalog } from '../types/catalog';
import { formatCompact, formatSigned, displayUnit, scaled } from '../utils/format';
import { PALETTE, type Palette } from '../utils/palette';
import { areaName, commodityFor, lensTitle, unitLabel } from '../utils/labels';

setWorkerUrl(workerUrl);

let mapInstance: MLMap | null = null;
export const getMap = () => mapInstance;

type Bounds = [[number, number], [number, number]];

function bboxOf(geom: Geometry): Bounds | null {
  let minX = 180, minY = 90, maxX = -180, maxY = -90;
  const visit = (c: unknown): void => {
    if (Array.isArray(c) && typeof c[0] === 'number') {
      const [x, y] = c as [number, number];
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    } else if (Array.isArray(c)) c.forEach(visit);
  };
  if ('coordinates' in geom) visit(geom.coordinates);
  // Antimeridian-spanning countries (e.g. Russia, Fiji) would produce a world-wide box: clamp to label area.
  if (maxX - minX > 300) return null;
  return minX <= maxX ? [[minX, minY], [maxX, maxY]] : null;
}

function graticule(): FeatureCollection {
  const features: Feature[] = [];
  for (let lon = -180; lon <= 180; lon += 30) features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: Array.from({ length: 33 }, (_, i) => [lon, -80 + i * 5]) } });
  for (let lat = -60; lat <= 60; lat += 30) features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: Array.from({ length: 73 }, (_, i) => [-180 + i * 5, lat]) } });
  return { type: 'FeatureCollection', features };
}

function patternImage(kind: 'hatch' | 'hex', color: string, size = 16): ImageData {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  ctx.strokeStyle = color;
  ctx.lineWidth = kind === 'hatch' ? 1.6 : 1;
  if (kind === 'hatch') {
    ctx.beginPath();
    ctx.moveTo(0, size); ctx.lineTo(size, 0);
    ctx.moveTo(-size / 2, size / 2); ctx.lineTo(size / 2, -size / 2);
    ctx.moveTo(size / 2, size * 1.5); ctx.lineTo(size * 1.5, size / 2);
    ctx.stroke();
  } else {
    // decorative hexagon lattice (illustrative only; carries no data)
    const r = size / 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      const x = r + (r - 1) * Math.cos(a), y = r + (r - 1) * Math.sin(a);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  return ctx.getImageData(0, 0, size, size);
}

function applyTheme(map: MLMap, p: Palette) {
  map.setPaintProperty('ocean', 'background-color', p.ocean);
  map.setPaintProperty('graticule', 'line-color', p.graticule);
  map.setPaintProperty('land', 'fill-color', p.land);
  map.setPaintProperty('choropleth', 'fill-color', ['coalesce', ['feature-state', 'color'], p.land]);
  map.setPaintProperty('borders', 'line-color', p.border);
  map.setPaintProperty('disputed', 'fill-color', p.disputed);
  map.setPaintProperty('highlight', 'line-color', ['case', ['boolean', ['feature-state', 'selected'], false], p.selected, p.hover]);
  map.setPaintProperty('symbols', 'circle-color', p.symbol);
  map.setPaintProperty('symbols', 'circle-stroke-color', p.symbolStroke);
  ensurePatterns(map, p);
}

function ensurePatterns(map: MLMap, p: Palette) {
  for (const [id, kind, color] of [['hatch', 'hatch', p.border], ['hex', 'hex', p.borderStrong]] as const) {
    if (map.hasImage(id)) map.updateImage(id, patternImage(kind, color));
    else map.addImage(id, patternImage(kind, color), { pixelRatio: 2 });
  }
}

interface TooltipState { x: number; y: number; props: MapProps }

export function WorldMap({ model }: { model: MapModel }) {
  const { t, i18n } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [tip, setTip] = useState<TooltipState | null>(null);
  const geoRef = useRef<FeatureCollection<Geometry, MapProps> | null>(null);
  const boundsRef = useRef<Map<number, Bounds>>(new Map());
  const prevIds = useRef<Set<number>>(new Set());
  const app = useApp();
  const catalog = app.catalog as Catalog;
  const palette = PALETTE[resolvedTheme(app.theme)];
  const reduceMotion = app.lowBandwidth || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  // Create the map once.
  useEffect(() => {
    if (!ref.current) return;
    const map = new MLMap({
      container: ref.current,
      style: { version: 8, sources: {}, layers: [{ id: 'ocean', type: 'background', paint: { 'background-color': palette.ocean } }] },
      center: [15, 18],
      zoom: window.innerWidth < 760 ? 0.35 : 1.25,
      minZoom: 0.2,
      maxZoom: 7,
      attributionControl: false,
      renderWorldCopies: false,
      dragRotate: false,
      pitchWithRotate: false,
      canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true },
    });
    map.touchZoomRotate.disableRotation();
    // Keep the visual centre of the map clear of the docked panels on wide screens.
    const pad = () => (window.innerWidth > 1060 ? { left: 300, right: 410, top: 10, bottom: 210 } : { left: 0, right: 0, top: 120, bottom: 120 });
    map.setPadding(pad());
    map.fitBounds([[-168, -50], [178, 74]], { padding: 10, duration: 0 });
    window.addEventListener('resize', () => map.setPadding(pad()));
    map.addControl(new AttributionControl({ compact: true, customAttribution: 'Boundaries: Natural Earth · Data: FAO FAOSTAT (CC BY 4.0)' }), 'bottom-right');
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    map.getCanvas().setAttribute('aria-label', 'World map');
    mapInstance = map;
    map.on('load', async () => {
      const geo = await loadGeometry();
      geoRef.current = geo;
      geo.features.forEach((f) => {
        if (f.properties.area !== undefined) {
          const b = bboxOf(f.geometry);
          if (b) boundsRef.current.set(f.properties.area, b);
        }
      });
      ensurePatterns(map, palette);
      map.addSource('geo', { type: 'geojson', data: geo });
      map.addSource('graticule', { type: 'geojson', data: graticule() });
      map.addSource('points', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addSource('icons', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'graticule', type: 'line', source: 'graticule', paint: { 'line-color': palette.graticule, 'line-width': 0.6 } });
      map.addLayer({ id: 'land', type: 'fill', source: 'geo', paint: { 'fill-color': palette.land } });
      map.addLayer({ id: 'choropleth', type: 'fill', source: 'geo', filter: ['==', ['get', 'kind'], 'country'], paint: { 'fill-color': ['coalesce', ['feature-state', 'color'], palette.land], 'fill-color-transition': { duration: reduceMotion ? 0 : 450 } } });
      map.addLayer({ id: 'texture', type: 'fill', source: 'geo', filter: ['==', ['get', 'kind'], 'country'], paint: { 'fill-pattern': 'hex', 'fill-opacity': 0.07 } });
      map.addLayer({ id: 'disputed', type: 'fill', source: 'geo', filter: ['==', ['get', 'kind'], 'disputed'], paint: { 'fill-color': palette.disputed } });
      map.addLayer({ id: 'disputed-hatch', type: 'fill', source: 'geo', filter: ['==', ['get', 'kind'], 'disputed'], paint: { 'fill-pattern': 'hatch', 'fill-opacity': 0.8 } });
      map.addLayer({ id: 'borders', type: 'line', source: 'geo', paint: { 'line-color': palette.border, 'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.35, 4, 1] } });
      map.addLayer({ id: 'highlight', type: 'line', source: 'geo', filter: ['==', ['get', 'kind'], 'country'], paint: {
        'line-color': ['case', ['boolean', ['feature-state', 'selected'], false], palette.selected, palette.hover],
        'line-width': ['case', ['boolean', ['feature-state', 'selected'], false], 2.6, ['boolean', ['feature-state', 'compare'], false], 2, ['boolean', ['feature-state', 'hover'], false], 1.6, 0],
      } });
      map.addLayer({ id: 'symbols', type: 'circle', source: 'points', paint: {
        'circle-radius': ['get', 'r'], 'circle-color': palette.symbol, 'circle-stroke-color': palette.symbolStroke, 'circle-stroke-width': 1,
      } });
      map.addLayer({ id: 'icons', type: 'symbol', source: 'icons', layout: { 'icon-image': ['get', 'icon'], 'icon-size': 0.5, 'icon-allow-overlap': true, 'icon-offset': [0, -36] } });
      applyTheme(map, palette);
      setReady(true);
    });
    const onMove = (e: MapMouseEvent) => {
      const f = map.queryRenderedFeatures(e.point, { layers: ['disputed', 'choropleth', 'land'] })[0];
      const props = f?.properties as MapProps | undefined;
      const id = props?.area;
      const prev = useApp.getState().hovered;
      if (prev !== null && prev !== id) map.setFeatureState({ source: 'geo', id: prev }, { hover: false });
      if (id !== undefined && props?.kind === 'country') map.setFeatureState({ source: 'geo', id }, { hover: true });
      useApp.setState({ hovered: id ?? null });
      map.getCanvas().style.cursor = props?.kind === 'country' ? 'pointer' : '';
      setTip(props ? { x: Math.min(e.point.x + 14, map.getContainer().clientWidth - 250), y: Math.max(8, e.point.y - 12), props } : null);
    };
    map.on('mousemove', onMove);
    map.on('mouseout', () => setTip(null));
    map.on('click', (e: MapMouseEvent) => {
      const f = map.queryRenderedFeatures(e.point, { layers: ['disputed', 'choropleth'] })[0];
      const props = f?.properties as MapProps | undefined;
      if (props?.kind === 'country' && props.area !== undefined) useApp.getState().select(Number(props.area));
    });
    return () => {
      map.remove();
      mapInstance = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Theme
  useEffect(() => {
    const map = mapInstance;
    if (ready && map) applyTheme(map, palette);
  }, [ready, palette]);

  // Choropleth colours
  useEffect(() => {
    const map = mapInstance;
    if (!ready || !map) return;
    prevIds.current.forEach((id) => {
      if (!model.colors.has(id)) map.setFeatureState({ source: 'geo', id }, { color: null });
    });
    model.colors.forEach((color, id) => map.setFeatureState({ source: 'geo', id }, { color }));
    prevIds.current = new Set(model.colors.keys());
  }, [ready, model.colors]);

  // Proportional symbols and leading-producer icons
  useEffect(() => {
    const map = mapInstance;
    const geo = geoRef.current;
    if (!ready || !map || !geo) return;
    const showSymbols = app.symbols && !app.lowBandwidth && model.lens.symbol === 'proportional' && model.view === 'value';
    const pts: Feature<Point>[] = [];
    const iconPts: Feature<Point>[] = [];
    const values = [...model.displayValue.entries()].filter(([a, v]) => catalog.areas[String(a)]?.kind === 'country' && v > 0);
    const max = Math.max(1, ...values.map(([, v]) => v));
    const byArea = new Map(geo.features.filter((f) => f.properties.area !== undefined).map((f) => [f.properties.area as number, f.properties]));
    if (showSymbols) {
      for (const [a, v] of values) {
        const p = byArea.get(a);
        if (p?.lx !== undefined && p.ly !== undefined) pts.push({ type: 'Feature', properties: { r: Math.max(1.5, Math.sqrt(v / max) * 26), a }, geometry: { type: 'Point', coordinates: [p.lx, p.ly] } });
      }
      pts.sort((x, y) => (y.properties?.r as number) - (x.properties?.r as number));
    }
    const commodity = commodityFor(catalog, model.lens, app.item);
    if (showSymbols && commodity) {
      const iconId = `ico-${commodity.icon}`;
      if (!map.hasImage(iconId)) map.addImage(iconId, iconImage(commodity.icon, palette.borderStrong, resolvedTheme(app.theme) === 'dark' ? '#18232c' : '#fbf8f0'), { pixelRatio: 2 });
      values.sort((x, y) => y[1] - x[1]).slice(0, 5).forEach(([a]) => {
        const p = byArea.get(a);
        if (p?.lx !== undefined && p.ly !== undefined) iconPts.push({ type: 'Feature', properties: { icon: iconId }, geometry: { type: 'Point', coordinates: [p.lx, p.ly] } });
      });
    }
    (map.getSource('points') as GeoJSONSource).setData({ type: 'FeatureCollection', features: pts });
    (map.getSource('icons') as GeoJSONSource).setData({ type: 'FeatureCollection', features: iconPts });
  }, [ready, model.displayValue, model.lens, model.view, app.symbols, app.lowBandwidth, app.item, app.theme, catalog, palette]);

  // Selection, comparison highlight, fly-to
  useEffect(() => {
    const map = mapInstance;
    if (!ready || !map) return;
    geoRef.current?.features.forEach((f) => {
      if (f.id !== undefined) map.setFeatureState({ source: 'geo', id: f.id }, { selected: f.id === app.selected, compare: app.compare.includes(f.id as number) });
    });
    if (app.selected !== null) {
      const b = boundsRef.current.get(app.selected);
      if (b) map.fitBounds(b, { padding: 40, maxZoom: 3.5, duration: reduceMotion ? 0 : 1200 });
    }
  }, [ready, app.selected, app.compare, reduceMotion]);

  // Texture, projection
  useEffect(() => {
    const map = mapInstance;
    if (!ready || !map) return;
    map.setLayoutProperty('texture', 'visibility', app.atlasTexture && !app.lowBandwidth ? 'visible' : 'none');
    map.setProjection({ type: app.globe && !app.lowBandwidth ? 'globe' : 'mercator' });
  }, [ready, app.atlasTexture, app.lowBandwidth, app.globe]);

  const locale = numberLocale(i18n.language);
  const tipContent = (() => {
    if (!tip) return null;
    const p = tip.props;
    if (p.kind === 'disputed') return <><strong>{p.name}</strong><span className="tip-sub">{t('map.disputed')}</span></>;
    if (p.kind === 'nodata' || p.area === undefined) return <><strong>{p.name}</strong><span className="tip-sub">{t('map.no_data')}</span></>;
    const o = model.observations.get(Number(p.area));
    const name = areaName(catalog, Number(p.area), i18n.language);
    const dv = model.displayValue.get(Number(p.area));
    let valueText = t('map.no_record');
    if (o?.censored) valueText = `${o.censored} ${unitLabel(t, model.meta?.unit ?? '')}`;
    else if (model.view === 'change' && dv !== undefined) valueText = `${formatSigned(dv, locale)} %`;
    else if (o?.value !== null && o?.value !== undefined) valueText = `${formatCompact(scaled(o.value, model.meta?.unit ?? ''), locale)} ${t(`units.${displayUnit(model.meta?.unit ?? '').unitKey}`, { defaultValue: model.meta?.unit })}`;
    else if (o?.flag) valueText = t(`status.${catalog.flags[o.flag]?.status ?? 'missing'}`);
    return (
      <>
        <span className="tip-value">{valueText}</span>
        <strong>{name}</strong>
        <span className="tip-sub">{lensTitle(t, model.lens, catalog, app.item)} · {o?.periodLabel ?? model.periodKey}{o?.flag ? ` · ${t('panel.flag')} ${o.flag}` : ''}</span>
      </>
    );
  })();

  return (
    <div className="map-wrap" role="region" aria-label={t('map.label', { indicator: lensTitle(t, model.lens, catalog, app.item), period: model.periodKey ?? '' })}>
      <div ref={ref} className="map" data-testid="map" data-ready={ready ? 'true' : 'false'} />
      {tip && tipContent && (
        <div className="tooltip" style={{ left: tip.x, top: tip.y }} role="status">
          {tipContent}
        </div>
      )}
    </div>
  );
}
