import { isIP } from 'node:net'
import { promises as dns } from 'node:dns'
import { ApiError } from '../../lib/errors.js'

export interface IpResolver {
  resolve4: (host: string) => Promise<string[]>
  resolve6?: (host: string) => Promise<string[]>
}

const BLOCKED_V4 = [
  /^0\./, /^10\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, /^127\./, /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./, /^192\.0\.0\./, /^192\.0\.2\./, /^192\.168\./,
  /^198\.1[89]\./, /^198\.51\.100\./, /^203\.0\.113\./, /^22[4-9]\./, /^2[3-4]\d\./,
]

/** Vrai si l'IP est publique (bloque loopback, privées, link-local, CGNAT, doc, multicast, IPv6 ULA/loopback). */
export function isPublicIp(ip: string): boolean {
  const v = ip.toLowerCase().trim()
  if (v.startsWith('::ffff:')) return isPublicIp(v.slice(7))
  const kind = isIP(v)
  if (kind === 4) return !BLOCKED_V4.some((re) => re.test(v))
  if (kind === 6) {
    return !(v === '::' || v === '::1' || v.startsWith('fc') || v.startsWith('fd') || /^fe[89ab]/.test(v))
  }
  return false
}

function defaultResolver(): IpResolver {
  return { resolve4: (h) => dns.resolve4(h), resolve6: (h) => dns.resolve6(h) }
}

/**
 * Garde SSRF : n'accepte que http(s) vers une IP publique (résolution DNS incluse,
 * anti rebinding DNS : toutes les IP résolues doivent être publiques).
 */
export async function assertPublicHttpUrl(raw: string, deps: { resolver?: IpResolver } = {}): Promise<URL> {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new ApiError(400, 'INVALID_URL', `URL invalide : "${raw.slice(0, 120)}".`)
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ApiError(400, 'INVALID_URL_PROTOCOL', 'Seuls http: et https: sont autorisés.')
  }
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (isIP(host)) {
    if (!isPublicIp(host)) throw new ApiError(400, 'SSRF_BLOCKED', `IP interdite : ${host}.`)
    return url
  }
  const resolver = deps.resolver ?? defaultResolver()
  let ips: string[] = []
  try {
    ips = await resolver.resolve4(host)
  } catch {
    try {
      ips = (await resolver.resolve6?.(host)) ?? []
    } catch {
      ips = []
    }
  }
  if (ips.length === 0) throw new ApiError(400, 'SSRF_UNRESOLVABLE', `Hôte non résoluble : ${host}.`)
  for (const ip of ips) {
    if (!isPublicIp(ip)) throw new ApiError(400, 'SSRF_BLOCKED', `${host} résout vers une IP privée/interdite (${ip}).`)
  }
  return url
}
