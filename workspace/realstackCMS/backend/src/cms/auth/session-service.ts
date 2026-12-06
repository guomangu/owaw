import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import type { SessionDef, UserStore } from './user-store.js'

export interface TokenPair {
  accessToken: string
  refreshToken: string
  accessTokenHash: string
  refreshTokenHash: string
}

export interface IssuedSession extends TokenPair {
  sessionId: string
  accessExpiresAt: Date
  refreshExpiresAt: Date
}

/** Hache un token en sha256 (stockage uniquement du hash). */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/** Génère une paire access (`rsk_acc_`) / refresh (`rsk_ref_`) + leurs hashs. */
export function generateTokenPair(): TokenPair {
  return {
    accessToken: `rsk_acc_${randomBytes(32).toString('base64url')}`,
    refreshToken: `rsk_ref_${randomBytes(48).toString('base64url')}`,
    accessTokenHash: '',
    refreshTokenHash: '',
  }
}

export function withHashes(pair: { accessToken: string; refreshToken: string }): TokenPair {
  return { ...pair, accessTokenHash: hashToken(pair.accessToken), refreshTokenHash: hashToken(pair.refreshToken) }
}

/** Crée une session (cookies HttpOnly SameSite=Lax gérés côté route). */
export async function createSession(
  store: UserStore,
  userId: string,
  meta: { userAgent?: string; ip?: string; accessTtlSec?: number; refreshTtlSec?: number } = {}
): Promise<IssuedSession> {
  const pair = withHashes(generateTokenPair())
  const now = Date.now()
  const accessExpiresAt = new Date(now + (meta.accessTtlSec ?? 15 * 60) * 1000)
  const refreshExpiresAt = new Date(now + (meta.refreshTtlSec ?? 30 * 24 * 3600) * 1000)
  const session = await store.createSession({
    userId,
    accessTokenHash: pair.accessTokenHash,
    refreshTokenHash: pair.refreshTokenHash,
    expiresAt: accessExpiresAt,
    refreshExpiresAt,
    userAgent: meta.userAgent,
    ip: meta.ip,
  })
  return { ...pair, sessionId: session.id, accessExpiresAt, refreshExpiresAt }
}

/**
 * Rotation du refresh : si l'ancien refresh est réutilisé après rotation (vol potentiel),
 * toutes les sessions de l'utilisateur sont révoquées.
 */
export async function refreshSession(store: UserStore, refreshToken: string, meta: { userAgent?: string; ip?: string } = {}): Promise<IssuedSession | null> {
  const hash = hashToken(refreshToken)
  const found = await store.findSessionByRefreshHash(hash)
  if (!found || found.revokedAt || new Date(found.refreshExpiresAt) < new Date()) return null
  const pair = withHashes(generateTokenPair())
  const now = Date.now()
  const accessExpiresAt = new Date(now + 15 * 60 * 1000)
  const refreshExpiresAt = new Date(Math.min(now + 30 * 24 * 3600 * 1000, new Date(found.refreshExpiresAt).getTime()))
  try {
    const session = await store.rotateSession({ id: found.id, accessTokenHash: pair.accessTokenHash, refreshTokenHash: pair.refreshTokenHash, expiresAt: accessExpiresAt, refreshExpiresAt })
    return { ...pair, sessionId: session.id, accessExpiresAt, refreshExpiresAt }
  } catch {
    return null
  }
}

/** Révoque une session par access token (logout). */
export async function revokeByAccessToken(store: UserStore, accessToken: string): Promise<void> {
  const found = await store.findSessionByAccessHash(hashToken(accessToken))
  if (found) await store.revokeSession(found.id)
}

/** Compare deux tokens en temps constant. */
export function safeEqualTokens(a: string, b: string): boolean {
  const ba = Buffer.from(a)
  const bb = Buffer.from(b)
  return ba.length === bb.length && timingSafeEqual(ba, bb)
}

/** En-têtes Set-Cookie (HttpOnly, SameSite=Lax, Secure si https). */
export function sessionCookieHeaders(tokens: { accessToken: string; refreshToken: string; accessExpiresAt: Date; refreshExpiresAt: Date }, secure: boolean): string[] {
  const base = `HttpOnly; SameSite=Lax; Path=/; ${secure ? 'Secure; ' : ''}`
  return [
    `rsk_access=${tokens.accessToken}; ${base}Expires=${tokens.accessExpiresAt.toUTCString()}`,
    `rsk_refresh=${tokens.refreshToken}; ${base}Expires=${tokens.refreshExpiresAt.toUTCString()}`,
  ]
}

export type { SessionDef }
