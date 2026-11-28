// The only module that performs network requests. All assets are static files under /data.
import { feature } from 'topojson-client';
import type { FeatureCollection, Geometry } from 'geojson';
import type { Topology } from 'topojson-specification';
import type { AreaProfile, Catalog, SeriesData } from '../types/catalog';

export class DataError extends Error {
  constructor(message: string, readonly url: string, readonly status?: number) {
    super(message);
    this.name = 'DataError';
  }
}

const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
const cache = new Map<string, Promise<unknown>>();

export const safeName = (seriesId: string) => seriesId.replace(/@/g, '__');
export const dataUrl = (path: string) => `${base}data/${path}`;

async function fetchJson<T>(path: string): Promise<T> {
  const url = dataUrl(path);
  let res: Response;
  try {
    res = await fetch(url, { credentials: 'omit' });
  } catch {
    throw new DataError('network', url);
  }
  if (!res.ok) throw new DataError(`http_${res.status}`, url, res.status);
  try {
    return (await res.json()) as T;
  } catch {
    throw new DataError('parse', url);
  }
}

function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  let p = cache.get(key) as Promise<T> | undefined;
  if (!p) {
    p = load();
    cache.set(key, p);
    p.catch(() => cache.delete(key)); // allow retry after failure
  }
  return p;
}

export const loadCatalog = () => cached('catalog', () => fetchJson<Catalog>('catalog.json'));

export const loadSeries = (id: string) => {
  if (!/^[A-Z]+\.[0-9A-Za-z]+(\.[0-9]+)?(@[a-z_]+)?$/.test(id)) {
    return Promise.reject(new DataError('invalid_series_id', id));
  }
  return cached(`s:${id}`, () => fetchJson<SeriesData>(`series/${safeName(id)}.json`));
};

export const loadProfile = (code: number) => {
  if (!Number.isInteger(code) || code < 0) return Promise.reject(new DataError('invalid_area', String(code)));
  return cached(`a:${code}`, () => fetchJson<AreaProfile>(`areas/${code}.json`));
};

export interface MapProps {
  id: string;
  kind: 'country' | 'nodata' | 'disputed';
  area?: number;
  name: string;
  lx?: number;
  ly?: number;
  note?: string;
}

export const loadGeometry = () =>
  cached('geo', async () => {
    const topo = await fetchJson<Topology>('geo/world.topo.json');
    const key = Object.keys(topo.objects)[0];
    const fc = feature(topo, topo.objects[key]) as unknown as FeatureCollection<Geometry, MapProps>;
    fc.features.forEach((f) => {
      if (f.properties.kind === 'country' && f.properties.area !== undefined) f.id = f.properties.area;
    });
    return fc;
  });

export function clearCache() {
  cache.clear();
}
