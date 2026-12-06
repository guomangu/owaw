import { useCallback, useEffect, useRef, useState } from 'react';
import { cmsRender } from '../api/cms-render-client';
import type { RenderedPage, RenderRedirect } from '../types';
import { cacheGet, cacheKey, cacheSet } from '@/services/local-cache';

interface SitePageState {
  data: RenderedPage | RenderRedirect | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/** Payload SSR inject\u00e9 par le backend dans <script id="__rs-data"> (hydratation sans attente r\u00e9seau). */
function readSsrPayload(siteSlug: string, path: string): RenderedPage | null {
  if (typeof window === 'undefined') return null;
  const payload = (window as unknown as { __RS_DATA__?: { site?: string; path?: string } }).__RS_DATA__;
  if (!payload || payload.site !== siteSlug) return null;
  const norm = (value: string) => (value || '/').replace(/\/+$/, '') || '/';
  if (norm(payload.path ?? '/') !== norm(path)) return null;
  return payload as unknown as RenderedPage;
}

/** R\u00e9sout une page publique /s/[siteSlug]/... avec ETag (304) + caches 2/3 (+ payload SSR). */
export function useSitePage(siteSlug: string, path: string, locale = 'fr'): SitePageState {
  const ssrData = readSsrPayload(siteSlug, path);
  const [data, setData] = useState<RenderedPage | RenderRedirect | null>(ssrData);
  const [loading, setLoading] = useState(!ssrData);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const etagRef = useRef<string | null>(null);

  useEffect(() => {
    // Paramètre de route pas encore disponible (montage client) : ne rien requêter
    // (loading reste à son état initial, true tant qu'aucune donnée n'est arrivée).
    if (!siteSlug) return;
    const controller = new AbortController();
    let cancelled = false;
    const key = cacheKey('render', siteSlug, path, locale);
    (async () => {
      const cached = await cacheGet<RenderedPage>(key).catch(() => null);
      if (!cancelled && cached) {
        setData(cached);
        setLoading(false);
      }
      try {
        const result = await cmsRender.resolve(siteSlug, path, locale, etagRef.current ?? undefined, controller.signal);
        if (cancelled || controller.signal.aborted) return;
        etagRef.current = result.etag;
        if (!result.notModified && !('redirect' in result.data)) {
          await cacheSet(key, result.data, 60).catch(() => {});
        }
        setData(result.data);
        setError(null);
      } catch (err) {
        if (cancelled || controller.signal.aborted) return;
        const cachedAgain = await cacheGet<RenderedPage>(key).catch(() => null);
        setData(cachedAgain);
        setError(cachedAgain ? null : err instanceof Error ? err.message : 'Page indisponible.');
      } finally {
        if (!cancelled && !controller.signal.aborted) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [siteSlug, path, locale, tick]);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setTick((n) => n + 1);
  }, []);

  return { data, loading, error, reload };
}
