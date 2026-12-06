import { createContext, useContext, type ReactNode } from 'react';
import { useLocalSearchParams } from 'expo-router';

const StudioSiteSlugContext = createContext<string | null>(null);

function fromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const match = /^\/studio\/([^/?#]+)/.exec(window.location.pathname);
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * Slug résolu par le layout `studio/[siteSlug]` (params du routeur, sinon URL).
 * C'est la valeur fournie au contexte : fiable dès le premier rendu des écrans,
 * même si Expo Router ne leur a pas encore propagé les params de route.
 */
export function useStudioSiteSlugSource(): string | null {
  const { siteSlug } = useLocalSearchParams<{ siteSlug?: string | string[] }>();
  const fromParams = Array.isArray(siteSlug) ? siteSlug[0] : siteSlug;
  return fromParams || fromUrl() || null;
}

export function StudioSiteSlugProvider({ slug, children }: { slug: string; children: ReactNode }) {
  return <StudioSiteSlugContext.Provider value={slug}>{children}</StudioSiteSlugContext.Provider>;
}

/** Slug du site courant dans les écrans Studio : contexte du layout d'abord, puis params/URL. */
export function useStudioSiteSlug(): string {
  const fromContext = useContext(StudioSiteSlugContext);
  const fallback = useStudioSiteSlugSource();
  return fromContext ?? fallback ?? '';
}
