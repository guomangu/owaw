import type { SiteDef } from '../registry/registry.types.js'

export type SiteLocaleInfo = Pick<SiteDef, 'defaultLocale' | 'locales' | 'localeFallback'>

/** Normalise une locale (trim, 10 caractères max). */
export function normalizeLocale(locale: string): string {
  return locale.trim().slice(0, 10)
}

/** Locales activées du site (defaultLocale si la liste est vide). */
export function enabledLocalesOf(site: SiteLocaleInfo): string[] {
  const list = site.locales.map(normalizeLocale).filter(Boolean)
  return list.length > 0 ? list : [normalizeLocale(site.defaultLocale)]
}

/** Vrai si la locale est activée sur le site. */
export function isLocaleEnabled(site: SiteLocaleInfo, locale: string): boolean {
  return enabledLocalesOf(site).includes(normalizeLocale(locale))
}

/**
 * Chaîne de fallback d'une locale : locale_fallback explicite (fr-CH -> fr)
 * puis defaultLocale, filtrée aux locales activées, avec garde-fou de cycle.
 */
export function localeFallbackChain(site: SiteLocaleInfo | null, locale: string): string[] {
  if (!site) return []
  const requested = normalizeLocale(locale)
  const enabled = enabledLocalesOf(site)
  const chain: string[] = []
  const seen = new Set<string>([requested])
  let current = normalizeLocale(site.localeFallback[requested] ?? site.defaultLocale)
  while (current && !seen.has(current) && enabled.includes(current)) {
    seen.add(current)
    chain.push(current)
    current = normalizeLocale(site.localeFallback[current] ?? site.defaultLocale)
  }
  return chain
}

/** Locale effective d'une requête : explicite si activée, sinon defaultLocale. */
export function resolveRequestLocale(site: SiteLocaleInfo, requested?: string | null): string {
  const req = requested ? normalizeLocale(requested) : ''
  return req && isLocaleEnabled(site, req) ? req : normalizeLocale(site.defaultLocale)
}

/** Découpe un préfixe de locale ('/fr/blog/x' -> { locale: 'fr', restPath: '/blog/x' }) si activé. */
export function splitLocalePrefix(site: SiteLocaleInfo, rawPath: string): { locale: string | null; restPath: string } {
  const segments = rawPath.split('/').filter(Boolean)
  if (segments.length > 0 && isLocaleEnabled(site, segments[0])) {
    const rest = segments.slice(1).join('/')
    return { locale: normalizeLocale(segments[0]), restPath: rest ? `/${rest}` : '/' }
  }
  return { locale: null, restPath: rawPath.startsWith('/') ? rawPath : `/${rawPath}` }
}

/** Reconstruit un chemin préfixé par locale ('/fr' + '/blog/x' -> '/fr/blog/x'). */
export function localePrefixPath(locale: string, path: string): string {
  const rest = path.startsWith('/') ? path : `/${path}`
  return `/${normalizeLocale(locale)}${rest === '/' ? '' : rest}`
}
