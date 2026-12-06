import { Worker, type Job } from 'bullmq'
import { eq } from 'drizzle-orm'
import { redisConnection } from '../config/redis.js'
import { getDb } from '../db/client.js'
import { cmsDlq, cmsWebhookDeliveries, cmsWebhooks } from '../db/schema.js'
import { runWebhookDelivery, WEBHOOK_DELIVER_QUEUE, type WebhookDeliverDeps, type WebhookDeliverPayload } from '../core/webhook-delivery.js'

/** Deps réels Drizzle + BullMQ. */
export function createRealWebhookDeliverDeps(): WebhookDeliverDeps {
  return {
    findWebhook: async (id) => {
      const [row] = await getDb().select().from(cmsWebhooks).where(eq(cmsWebhooks.id, id)).limit(1)
      return row ?? null
    },
    recordDelivery: async (input) => {
      await getDb().insert(cmsWebhookDeliveries).values(input)
    },
    fetchImpl: fetch,
    recordDlq: async (input) => {
      await getDb().insert(cmsDlq).values({ siteId: input.siteId, kind: 'webhook', refId: input.refId, eventType: input.eventType, payload: input.payload, attempts: input.attempts, lastError: input.lastError })
    },
  }
}

/** Démarre le worker BullMQ cms-webhook-deliver (retries signés). */
export function startWebhookDeliverWorker(): Worker<WebhookDeliverPayload> {
  const deps = createRealWebhookDeliverDeps()
  const worker = new Worker<WebhookDeliverPayload>(
    WEBHOOK_DELIVER_QUEUE,
    async (job: Job<WebhookDeliverPayload>) => {
      await runWebhookDelivery(deps, job.data)
    },
    { connection: redisConnection(), concurrency: 4 }
  )
  worker.on('failed', (job, error) => console.error(`❌ webhook ${job?.data.webhookId ?? '?'} :`, error.message))
  return worker
}
