import { useCallback, useEffect, useState } from 'react';
import { ClientApiError } from '@/lib/api';
import { cacheGet, cacheKey, cacheSet } from '@/services/local-cache';

interface QueryState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  /** Code d'erreur API (ex. SESSION_EXPIRED) quand l'erreur est une ClientApiError. */
  errorCode: string | null;
  reload: () => void;
}

/**
 * Requ\u00eate CMS type SWR : cache m\u00e9moire + persistant d'abord, puis serveur
 * (AbortController au d\u00e9montage, loading remis dans finally, donn\u00e9es
 * pr\u00e9c\u00e9dentes conserv\u00e9es pendant le refresh pour \u00e9viter tout CLS).
 * `fetcher` doit \u00eatre stable (useCallback c\u00f4t\u00e9 appelant).
 */
export function useCmsQuery<T>(fetcher: (signal: AbortSignal) => Promise<T>, key: string, ttlSec = 60): QueryState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    const ck = cacheKey(key);
    (async () => {
      const cached = await cacheGet<T>(ck).catch(() => null);
      if (!cancelled && cached) {
        setData(cached);
        setLoading(false);
      }
      try {
        const fresh = await fetcher(controller.signal);
        if (cancelled || controller.signal.aborted) return;
        setData(fresh);
        setError(null);
        setErrorCode(null);
        await cacheSet(ck, fresh, ttlSec).catch(() => {});
      } catch (err) {
        if (cancelled || controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Erreur de chargement.');
        setErrorCode(err instanceof ClientApiError ? err.code : null);
      } finally {
        if (!cancelled && !controller.signal.aborted) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [fetcher, key, tick, ttlSec]);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setErrorCode(null);
    setTick((n) => n + 1);
  }, []);

  return { data, loading, error, errorCode, reload };
}
