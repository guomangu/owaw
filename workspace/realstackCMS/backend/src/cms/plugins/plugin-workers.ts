import { Worker, type Job } from 'bullmq'
import { redisConnection } from '../../lib/env.js'
import type { PluginContext, PluginWorkerDef } from './plugin.types.js'
import { collectPluginWorkers } from './plugin-registry.js'
import type { CmsPlugin } from './plugin.types.js'

/**
 * Démarre les workers BullMQ déclarés par les plugins (D15), in-process côté backend.
 * Retourne les workers pour fermeture propre au shutdown.
 */
export function startPluginWorkers(plugins: CmsPlugin[], ctx: PluginContext): Worker[] {
  return collectPluginWorkers(plugins, ctx).map((def: PluginWorkerDef & { plugin: string }) => {
    const worker = new Worker(
      def.queue,
      async (job: Job) => {
        if (job.name !== def.name) return
        await def.handler(job.data as never, ctx)
      },
      { connection: redisConnection(), concurrency: def.concurrency ?? 1 }
    )
    worker.on('failed', (job, error) => console.error(`❌ plugin ${def.plugin} ${def.queue}/${def.name} :`, error.message, job?.data))
    return worker
  })
}
