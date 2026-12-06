import { serve } from '@hono/node-server'
import { createApp } from './app.js'
import { createCmsContext } from './cms/cms-context.js'
import { buildAppDeps } from './bootstrap-deps.js'
import { closeDb } from './db/client.js'
import { runMigrations } from './db/migrate.js'
import { parsePort } from './lib/env.js'
import { closeQueues } from './lib/queue.js'
import { startPluginWorkers } from './cms/plugins/plugin-workers.js'

const port = parsePort(process.env.API_PORT, 3000)

async function runMigrationsWithRetry(maxAttempts = 30, delayMs = 1000): Promise<string[]> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await runMigrations()
    } catch (error) {
      const code = (error as { code?: string })?.code
      const transient = code === 'ECONNREFUSED' || code === 'ENOTFOUND' || code === '57P03' || code === 'EAI_AGAIN'
      if (!transient || attempt >= maxAttempts) throw error
      if (attempt === 1) {
        console.warn(`⏳ En attente de PostgreSQL (${code}) avant migrations…`)
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs))
    }
  }
}

const applied = await runMigrationsWithRetry()
if (applied.length > 0) {
  console.log(`📄 Migrations appliquées : ${applied.join(', ')}`)
}

const cms = createCmsContext()
const { appDeps, cmsFull } = await buildAppDeps(cms)
const app = createApp(appDeps)
const pluginWorkers = startPluginWorkers(appDeps.plugins ?? [], { cms: cmsFull })
const server = serve({ fetch: app.fetch, port }, (info) => {
  console.log(`🚀 API Hono prête sur http://localhost:${info.port}`)
})

let shuttingDown = false
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return
  shuttingDown = true
  console.log(`\n🛑 ${signal} reçu : arrêt propre de l'API…`)

  const guardrail = setTimeout(() => process.exit(1), 10_000)
  guardrail.unref()

  try {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    await Promise.all(pluginWorkers.map((w) => w.close()))
    await closeQueues()
    await closeDb()
    process.exit(0)
  } catch (error) {
    console.error('❌ Erreur lors de l’arrêt propre :', error)
    process.exit(1)
  }
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => void shutdown(signal))
}
