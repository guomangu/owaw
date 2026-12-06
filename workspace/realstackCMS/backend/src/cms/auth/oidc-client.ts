import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { ApiError } from '../../lib/errors.js'

export interface OidcConfig {
  issuer: string
  clientId: string
  clientSecret: string
  redirectUri: string
}

export interface OidcDiscovery {
  authorization_endpoint: string
  token_endpoint: string
  userinfo_endpoint: string
}

export interface OidcDeps {
  config: OidcConfig
  fetchImpl?: typeof fetch
}

let cachedDiscovery: { issuer: string; doc: OidcDiscovery } | null = null

/** Discovery OIDC (/.well-known/openid-configuration) avec cache par issuer. */
export async function discoverOidc(deps: OidcDeps): Promise<OidcDiscovery> {
  if (cachedDiscovery?.issuer === deps.config.issuer) return cachedDiscovery.doc
  const fetchImpl = deps.fetchImpl ?? fetch
  const url = deps.config.issuer.replace(/\/$/, '') + '/.well-known/openid-configuration'
  const res = await fetchImpl(url)
  if (!res.ok) throw new ApiError(502, 'OIDC_DISCOVERY_FAILED', `Discovery OIDC en échec (${res.status}).`)
  const doc = (await res.json()) as OidcDiscovery
  cachedDiscovery = { issuer: deps.config.issuer, doc }
  return doc
}

/** URL d'autorisation avec state signé (HMAC, TTL 10 min) anti-CSRF. */
export function buildAuthorizationUrl(doc: OidcDiscovery, config: OidcConfig, state: string, scope = 'openid email profile'): string {
  const url = new URL(doc.authorization_endpoint)
  url.searchParams.set('client_id', config.clientId)
  url.searchParams.set('redirect_uri', config.redirectUri)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope', scope)
  url.searchParams.set('state', state)
  return url.toString()
}

/** Crée et vérifie un state OIDC signé (HMAC-SHA256, expiry). */
export function createOidcState(secret: string, ttlSec = 600, now = Date.now()): string {
  const exp = Math.floor(now / 1000) + ttlSec
  const payload = `${exp}.${randomBytes(16).toString('hex')}`
  const sig = createHmac('sha256', secret).update(payload).digest('hex').slice(0, 32)
  return `${payload}.${sig}`
}

export function verifyOidcState(state: string, secret: string, now = Date.now()): boolean {
  const parts = state.split('.')
  if (parts.length !== 3) return false
  const exp = Number(parts[0])
  if (!Number.isFinite(exp) || exp * 1000 < now) return false
  const expected = createHmac('sha256', secret).update(`${parts[0]}.${parts[1]}`).digest('hex').slice(0, 32)
  const a = Buffer.from(parts[2])
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

/** Échange le code contre des tokens (POST token_endpoint, client_secret basic). */
export async function exchangeOidcCode(deps: OidcDeps, doc: OidcDiscovery, code: string): Promise<{ accessToken: string }> {
  const fetchImpl = deps.fetchImpl ?? fetch
  const body = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: deps.config.redirectUri })
  const res = await fetchImpl(doc.token_endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', authorization: 'Basic ' + Buffer.from(`${deps.config.clientId}:${deps.config.clientSecret}`).toString('base64') },
    body: body.toString(),
  })
  if (!res.ok) throw new ApiError(502, 'OIDC_TOKEN_FAILED', `Échange de code en échec (${res.status}).`)
  const json = (await res.json()) as { access_token?: string }
  if (!json.access_token) throw new ApiError(502, 'OIDC_TOKEN_MISSING', "access_token absent.")
  return { accessToken: json.access_token }
}

/** userinfo OIDC -> identité normalisée. */
export async function fetchOidcUserInfo(deps: OidcDeps, doc: OidcDiscovery, accessToken: string): Promise<{ sub: string; email: string; name: string }> {
  const fetchImpl = deps.fetchImpl ?? fetch
  const res = await fetchImpl(doc.userinfo_endpoint, { headers: { authorization: `Bearer ${accessToken}` } })
  if (!res.ok) throw new ApiError(502, 'OIDC_USERINFO_FAILED', `userinfo en échec (${res.status}).`)
  const json = (await res.json()) as { sub?: string; email?: string; name?: string }
  if (!json.sub || !json.email) throw new ApiError(502, 'OIDC_USERINFO_INVALID', 'sub/email manquants.')
  return { sub: json.sub, email: json.email, name: json.name ?? json.email }
}
