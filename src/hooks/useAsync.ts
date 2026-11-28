import { useEffect, useState } from 'react';

export type AsyncState<T> = { status: 'loading'; data?: T } | { status: 'ready'; data: T } | { status: 'error'; error: Error; data?: T };

interface Stored<T> { key: string; nonce: number; data?: T; error?: Error }

/** Load data for a key; keeps the previous value while refetching (no flash). */
export function useAsync<T>(key: string | null, load: () => Promise<T>): AsyncState<T> & { retry: () => void } {
  const [stored, setStored] = useState<Stored<T> | null>(null);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (key === null) return;
    let alive = true;
    load().then(
      (data) => alive && setStored({ key, nonce, data }),
      (error: Error) => alive && setStored((s) => ({ key, nonce, error, data: s?.data })),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, nonce]);
  const retry = () => setNonce((n) => n + 1);
  const current = stored && stored.key === key && stored.nonce === nonce;
  if (current && stored.error) return { status: 'error', error: stored.error, data: stored.data, retry };
  if (current && stored.data !== undefined) return { status: 'ready', data: stored.data, retry };
  return { status: 'loading', data: stored?.data, retry };
}
