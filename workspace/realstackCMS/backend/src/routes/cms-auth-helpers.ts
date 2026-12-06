import { ApiError } from '../lib/errors.js'
import type { RateLimiter } from '../lib/rate-limit.js'
import type { IssuedSession } from '../cms/auth/session-service.js'
import { sessionCookieHeaders } from '../cms/auth/session-service.js'

export interface SessionHelpers {
  limited: (c: { req: { header: (n: string) => string | undefined } }) => Promise<void>
  setSessionCookies: (c: { header: (name: string, value: string, opts?: { append?: boolean }) => void }, tokens: IssuedSession, secure: boolean) => void
  secure: boolean
}

export function createSessionHelpers(rateLimiter?: RateLimiter, secure = false): SessionHelpers {
  return {
    secure,
    limited: async (c) => {
      if (!rateLimiter) return
      const key = c.req.header('x-forwarded-for') ?? c.req.header('x-real-ip') ?? 'unknown'
      const res = await rateLimiter.check(`auth:${key}`)
      if (!res.allowed) throw new ApiError(429, 'RATE_LIMITED', 'Trop de tentatives, réessayez plus tard.', { retryAfterSec: res.retryAfterSec })
    },
    setSessionCookies: (c, tokens, sec) => {
      for (const cookie of sessionCookieHeaders(tokens, sec)) c.header('set-cookie', cookie, { append: true })
    },
  }
}
