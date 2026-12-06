/** Normalise un chemin ('/blog/x/' -> '/blog/x', racine '/'). */
export function normalizePath(path: string): string {
  if (!path.startsWith('/')) path = `/${path}`
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1)
  return path || '/'
}

/**
 * Match un pattern de route ('/blog/:slug', '/s/:site/*') contre un chemin.
 * Retourne les param\u00e8tres extraits ou null.
 */
export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const p = normalizePath(pattern).split('/').filter(Boolean)
  const a = normalizePath(path).split('/').filter(Boolean)
  const params: Record<string, string> = {}
  let i = 0
  for (; i < p.length; i += 1) {
    const segment = p[i]
    if (segment === '*') {
      params['*'] = a.slice(i).join('/')
      return params
    }
    if (i >= a.length) return null
    if (segment.startsWith(':')) {
      params[segment.slice(1)] = decodeURIComponent(a[i])
    } else if (segment !== a[i]) {
      return null
    }
  }
  return i === a.length ? params : null
}

/** Trouve la premi\u00e8re page dont le pattern correspond au chemin (statique d'abord). */
export function matchPage<T extends { path: string }>(pages: T[], path: string): { page: T; params: Record<string, string> } | null {
  const exact = pages.find((p) => normalizePath(p.path) === normalizePath(path))
  if (exact) return { page: exact, params: {} }
  for (const page of pages) {
    if (!page.path.includes(':')) continue
    const params = matchPath(page.path, path)
    if (params) return { page, params }
  }
  return null
}
