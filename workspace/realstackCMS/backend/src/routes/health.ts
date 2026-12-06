import { Hono } from 'hono'
import { renderPrometheus } from '../lib/metrics.js'

export interface HealthDeps {
  checkDb: () => Promise<boolean>
  checkRedis: () => Promise<boolean>
}

/**
 * Sondes Kubernetes-style + métriques :
 * `/health` (agrégé), `/health/live` (process vivant), `/health/ready` (DB + Redis), `/metrics` (Prometheus).
 */
export function createHealthRouter(deps: HealthDeps): Hono {
  const router = new Hono()

  router.get('/health', async (c) => {
    const [dbOk, redisOk] = await Promise.all([deps.checkDb(), deps.checkRedis()])
    const healthy = dbOk && redisOk
    return c.json(
      {
        status: healthy ? 'ok' : 'degraded',
        service: 'universal-stack-api',
        checks: { database: dbOk ? 'ok' : 'down', redis: redisOk ? 'ok' : 'down' },
        timestamp: new Date().toISOString(),
      },
      healthy ? 200 : 503
    )
  })

  router.get('/health/live', (c) => c.json({ status: 'alive', timestamp: new Date().toISOString() }))

  router.get('/health/ready', async (c) => {
    const [dbOk, redisOk] = await Promise.all([deps.checkDb(), deps.checkRedis()])
    const ready = dbOk && redisOk
    return c.json({ status: ready ? 'ready' : 'not_ready', checks: { database: dbOk ? 'ok' : 'down', redis: redisOk ? 'ok' : 'down' } }, ready ? 200 : 503)
  })

  router.get('/metrics', (c) => c.body(renderPrometheus(), 200, { 'content-type': 'text/plain; version=0.0.4; charset=utf-8' }))

  return router
}
