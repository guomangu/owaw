import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

export const TOKEN_PREFIX = 'rsk_ai_'
export const TOKEN_PREFIX_LEN = 12 // 'rsk_ai_' + 5 chars lisibles

/** Token g\u00e9n\u00e9r\u00e9 : clair (\u00e0 renvoyer 1 fois) + pr\u00e9fixe + hash SHA-256. */
export interface GeneratedToken {
  plaintext: string
  prefix: string
  hash: string
}

/** G\u00e9n\u00e8re un token `rsk_ai_<32 octets base64url>`. */
export function generateToken(): GeneratedToken {
  const raw = randomBytes(32).toString('base64url')
  const plaintext = `${TOKEN_PREFIX}${raw}`
  return { plaintext, prefix: plaintext.slice(0, TOKEN_PREFIX_LEN), hash: hashToken(plaintext) }
}

/** Hash SHA-256 hex du token (stock\u00e9 en DB). */
export function hashToken(plaintext: string): string {
  return createHash('sha256').update(plaintext).digest('hex')
}

/** Comparaison timing-safe de deux hashes hex (longueurs identiques requis). */
export function safeEqualHash(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'hex')
  const bb = Buffer.from(b, 'hex')
  if (ba.length !== bb.length) return false
  return timingSafeEqual(ba, bb)
}

/** Extrait le pr\u00e9fixe de recherche d'un token brut (12 premiers caract\u00e8res). */
export function tokenPrefixOf(plaintext: string): string {
  return plaintext.slice(0, TOKEN_PREFIX_LEN)
}
