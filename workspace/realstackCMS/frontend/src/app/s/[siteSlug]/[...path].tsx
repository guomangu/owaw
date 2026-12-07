import { SitePageScreen } from '@/cms/site-page-screen';
import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { collectAnalyticsEvent } from '@/cms/api/cms-analytics-client';

/** Route publique profonde d'un site : /s/:siteSlug/* (toutes les pages). */
export default function SitePathScreen() {
  const { siteSlug, path } = useLocalSearchParams<{ siteSlug: string; path?: string | string[] }>();
  useEffect(() => {
    const slug = Array.isArray(siteSlug) ? siteSlug[0] : siteSlug;
    if (!slug) return;
    const payload: Record<string, unknown> = { type: 'pageview', path: '/' + (Array.isArray(path) ? path.join('/') : path ?? '') };
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      for (const key of ['utm_source', 'utm_medium', 'utm_campaign']) { const value = params.get(key); if (value) payload[key] = value; }
    }
    void collectAnalyticsEvent(slug, payload).catch(() => {});
  }, [siteSlug, path]);
  return <SitePageScreen />;
}
