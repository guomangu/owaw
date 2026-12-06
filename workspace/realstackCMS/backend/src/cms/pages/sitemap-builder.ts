import type { SiteDef } from '../registry/registry.types.js'
import type { Page } from './page-repo.js'
import { normalizePath } from './route-matcher.js'

function escapeXml(value: string): string {
  return value.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!)
}

export interface SitemapEntry {
  path: string
  lastmod?: string
}

export interface HreflangLink {
  locale: string
  href: string
}

/** G\u00e9n\u00e8re le XML Sitemap des pages publi\u00e9es (+ hreflang xhtml:link si `hreflangFor` fourni). */
export function buildSitemap(
  site: SiteDef,
  pages: Page[],
  extraPaths: SitemapEntry[] = [],
  hreflangFor?: (path: string) => HreflangLink[]
): string {
  const base = site.domain ? `https://${site.domain}` : ''
  const entries: SitemapEntry[] = [
    ...pages.filter((p) => p.status === 'published').map((p) => ({ path: normalizePath(p.path) })),
    ...extraPaths,
  ]
  const seen = new Set<string>()
  const list = entries.filter((e) => !e.path.includes(':') && !seen.has(e.path) && seen.add(e.path))
  const altsOf = (e: SitemapEntry): HreflangLink[] => (hreflangFor ? hreflangFor(e.path) ?? [] : [])
  const anyAlts = list.some((e) => altsOf(e).length > 0)
  const lines = list.map((e) => {
    const open = `  <url><loc>${escapeXml(`${base}${e.path}`)}</loc>${e.lastmod ? `<lastmod>${escapeXml(e.lastmod)}</lastmod>` : ''}`
    const alts = altsOf(e).map((l) => `<xhtml:link rel="alternate" hreflang="${escapeXml(l.locale)}" href="${escapeXml(l.href)}"/>`)
    return alts.length > 0 ? `${open}${alts.join('')}</url>` : `${open}</url>`
  })
  const xhtml = anyAlts ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml"' : ''
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${xhtml}>\n${lines.join('\n')}\n</urlset>\n`
}
