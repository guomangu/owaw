import { localePrefixPath } from '../i18n/locale-service.js'
import { normalizeRedirectPath } from './redirect-service.js'

export interface SeoSiteInfo {
  domain: string | null
  defaultLocale: string
  locales: string[]
  slug: string
}

export interface SeoInput {
  path: string
  locale?: string
  site: SeoSiteInfo
  page?: { title: string; seo?: Record<string, unknown> } | null
  doc?: { slug: string | null; entityUid: string; data: Record<string, unknown> } | null
}

export interface SeoMeta {
  title: string
  description: string
  canonical: string
  og: Record<string, string>
  twitter: Record<string, string>
  jsonLd: Record<string, unknown>
  hreflang: { locale: string; href: string }[]
}

const truncate = (value: string, max = 160): string => (value.length > max ? `${value.slice(0, max - 1)}…` : value)

/**
 * Construit les métadonnées SEO d'une page publique : title, description, canonical,
 * OpenGraph, Twitter Cards, JSON-LD (WebPage/Article) et liens hreflang par locale activée.
 */
export function buildSeoMeta(input: SeoInput): SeoMeta {
  const site = input.site
  const base = site.domain ? `https://${site.domain}` : ''
  const locale = input.locale ?? site.defaultLocale
  const path = normalizeRedirectPath(input.path)
  const canonicalPath = localePrefixPath(locale, path)
  const canonical = `${base}${canonicalPath}`
  const pageSeo = (input.page?.seo ?? {}) as Record<string, unknown>
  const title = truncate(String(pageSeo.title ?? input.page?.title ?? input.doc?.data.titre ?? input.doc?.slug ?? `${site.slug} — ${path}`), 70)
  const description = truncate(String(pageSeo.description ?? input.doc?.data.description ?? input.doc?.data.resume ?? `Page ${path} du site ${site.slug}.`), 160)
  const image = String(pageSeo.ogImage ?? input.doc?.data.image ?? '')
  const jsonLd: Record<string, unknown> = input.doc
    ? { '@context': 'https://schema.org', '@type': 'Article', headline: title, description, datePublished: undefined, mainEntityOfPage: canonical }
    : { '@context': 'https://schema.org', '@type': 'WebPage', name: title, description, url: canonical }
  const hreflang = (site.locales.length > 0 ? site.locales : [site.defaultLocale]).map((l) => ({ locale: l, href: `${base}${localePrefixPath(l, path)}` }))
  return {
    title,
    description,
    canonical,
    og: { 'og:title': title, 'og:description': description, 'og:url': canonical, 'og:type': input.doc ? 'article' : 'website', ...(image ? { 'og:image': image } : {}) },
    twitter: { 'twitter:card': image ? 'summary_large_image' : 'summary', 'twitter:title': title, 'twitter:description': description, ...(image ? { 'twitter:image': image } : {}) },
    jsonLd,
    hreflang,
  }
}
