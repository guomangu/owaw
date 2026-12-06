import { ApiError } from '../../lib/errors.js'
import { REDIRECT_STATUSES, type RedirectDef, type RedirectStore } from './redirect-store.js'

export const MAX_REDIRECT_HOPS = 10

/** Normalise un chemin de redirection ('blog/x/' -> '/blog/x', racine '/'). */
export function normalizeRedirectPath(path: string): string {
  const p = path.startsWith('/') ? path : `/${path}`
  return p.length > 1 && p.endsWith('/') ? p.slice(0, -1) : p
}

/** Échappe les caractères regex d'un segment littéral. */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Compile une source : exacte, wildcard `/blog/*` ou regex (is_regex). */
export function compileSource(source: string, isRegex: boolean): RegExp {
  if (isRegex) return new RegExp(source)
  if (source.includes('*')) {
    return new RegExp(`^${source.split('*').map(escapeRegex).join('(.*)')}$`)
  }
  return new RegExp(`^${escapeRegex(source)}$`)
}

/** Applique les captures wildcard/regex dans la cible (`*` -> capture). */
export function applyTarget(target: string, match: RegExpMatchArray): string {
  let out = target
  match.slice(1).forEach((capture, i) => {
    out = out.replace('*', capture ?? '')
    void i
  })
  return out
}

export interface RedirectMatch {
  redirect: RedirectDef
  target: string
}

/** Première redirection qui matche le chemin (exact d'abord, puis wildcard/regex dans l'ordre). */
export function matchRedirect(redirects: RedirectDef[], path: string): RedirectMatch | null {
  const normalized = normalizeRedirectPath(path)
  const exact = redirects.filter((r) => !r.isRegex && !r.sourcePath.includes('*'))
  const rest = redirects.filter((r) => r.isRegex || r.sourcePath.includes('*'))
  for (const r of [...exact, ...rest]) {
    if (r.statusCode === 410) {
      if (compileSource(r.sourcePath, r.isRegex).test(normalized)) return { redirect: r, target: '' }
      continue
    }
    const m = compileSource(r.sourcePath, r.isRegex).exec(normalized)
    if (m) return { redirect: r, target: applyTarget(r.targetPath, m) }
  }
  return null
}

export interface ResolvedRedirect {
  statusCode: number
  target: string
  hops: number
}

/**
 * Suit la chaîne de redirections (max 10 sauts) avec détection de boucle :
 * lève 508 REDIRECT_LOOP si un chemin est revisité.
 */
export async function resolveChain(store: RedirectStore, siteId: string, path: string): Promise<ResolvedRedirect | null> {
  const seen = new Set<string>()
  let current = normalizeRedirectPath(path)
  let hops = 0
  let lastMatch: RedirectMatch | null = null
  for (;;) {
    if (seen.has(current)) throw new ApiError(508, 'REDIRECT_LOOP', `Boucle de redirection détectée sur ${current}.`)
    seen.add(current)
    const match = matchRedirect(await store.listBySite(siteId), current)
    if (!match) return lastMatch ? { statusCode: lastMatch.redirect.statusCode, target: current, hops } : null
    lastMatch = match
    if (match.redirect.statusCode === 410) return { statusCode: 410, target: '', hops }
    await store.incrementHits(match.redirect.id).catch(() => undefined)
    hops += 1
    if (hops > MAX_REDIRECT_HOPS) throw new ApiError(508, 'REDIRECT_LOOP', 'Trop de sauts de redirection.')
    current = normalizeRedirectPath(match.target)
  }
}

/** Valide une entrée de redirection (statut autorisé, chemins normalisés non vides). */
export function validateRedirectInput(input: { sourcePath: string; targetPath: string; statusCode: number; isRegex?: boolean }): void {
  if (!(REDIRECT_STATUSES as readonly number[]).includes(input.statusCode)) {
    throw new ApiError(400, 'REDIRECT_STATUS_INVALID', `status_code doit être l'un de ${REDIRECT_STATUSES.join(', ')}.`)
  }
  if (!input.sourcePath.trim() || !input.targetPath.trim()) {
    throw new ApiError(400, 'REDIRECT_PATH_REQUIRED', 'source_path et target_path sont requis.')
  }
}
