import { Redis, type RedisOptions } from 'ioredis'
import { redisConnection } from './env.js'

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  retryAfterSec: number
}

/** Port rate-limiter : fenêtre glissante, mémoire (dev) ou Redis (distribué, multi-réplicas). */
export interface RateLimiter {
  check: (key: string) => Promise<RateLimitResult>
}

export interface RateLimitOptions {
  windowMs: number
  max: number
}

/** Profils par catégorie de route (auth stricte, publique large, admin, IA/MCP). */
export const RATE_PROFILES = {
  auth: { windowMs: 60_000, max: 20 },
  public: { windowMs: 60_000, max: 120 },
  admin: { windowMs: 60_000, max: 300 },
  ai: { windowMs: 60_000, max: 30 },
} as const

/** Rate-limiter mémoire (fenêtre glissante) — repli dev sans Redis. */
export function createMemoryRateLimiter(opts: RateLimitOptions): RateLimiter {
  const hits = new Map<string, number[]>()
  return {
    check: async (key) => {
      const now = Date.now()
      const windowStart = now - opts.windowMs
      const list = (hits.get(key) ?? []).filter((t) => t > windowStart)
      hits.set(key, list)
      if (list.length >= opts.max) {
        const retryAfterSec = Math.max(1, Math.ceil((list[0] + opts.windowMs - now) / 1000))
        return { allowed: false, remaining: 0, retryAfterSec }
      }
      list.push(now)
      return { allowed: true, remaining: opts.max - list.length, retryAfterSec: 0 }
    },
  }
}

// Fenêtre glissante distribuée : ZSET par clé, ZREMRANGEBYSCORE + ZCARD, PEXPIRE.
const SLIDING_WINDOW_LUA = `
local key = KEYS[1]
local windowMs = tonumber(ARGV[1])
local max = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
redis.call('ZREMRANGEBYSCORE', key, 0, now - windowMs)
local count = redis.call('ZCARD', key)
if count >= max then
  local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')[2]
  return {0, math.max(1, math.ceil((tonumber(oldest) + windowMs - now) / 1000)), 0}
end
redis.call('ZADD', key, now, tostring(now) .. ':' .. tostring(math.random()))
redis.call('PEXPIRE', key, windowMs)
return {1, max - count - 1, 0}
`

export interface RedisLike {
  eval: (script: string, numKeys: number, ...args: (string | number)[]) => Promise<unknown>
}

/** Rate-limiter Redis (fenêtre glissante via Lua) — partagé entre tous les réplicas backend. */
export function createRedisRateLimiter(opts: RateLimitOptions, redis: RedisLike): RateLimiter {
  return {
    check: async (key) => {
      const now = Date.now()
      const out = (await redis['eval'](SLIDING_WINDOW_LUA, 1, `ratelimit:${key}`, opts.windowMs, opts.max, now)) as [number, number, number]
      const [allowed, remaining, retryAfterSec] = out
      return { allowed: allowed === 1, remaining: Math.max(0, remaining), retryAfterSec: retryAfterSec ?? 0 }
    },
  }
}

/** Fabrique selon l'env : Redis si REDIS_URL, sinon mémoire (dev). */
export function createRateLimiterFromEnv(opts: RateLimitOptions, env: NodeJS.ProcessEnv = process.env): RateLimiter {
  if (env.REDIS_URL) {
    const redis = new Redis(redisConnection(env.REDIS_URL) as RedisOptions)
    return createRedisRateLimiter(opts, redis)
  }
  return createMemoryRateLimiter(opts)
}
