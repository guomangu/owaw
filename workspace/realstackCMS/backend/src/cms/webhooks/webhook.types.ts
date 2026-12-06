import { z } from 'zod'

export interface WebhookDef {
  id: string
  siteId: string
  name: string
  url: string
  events: string[]
  secret: string
  enabled: boolean
  headers: Record<string, string>
  createdAt: string
  updatedAt: string
}

export interface DeliveryDef {
  id: string
  webhookId: string
  eventType: string
  payload: Record<string, unknown>
  statusCode: number | null
  latencyMs: number | null
  attempt: number
  delivered: boolean
  error: string | null
  createdAt: string
}

export const WebhookInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  url: z.string().trim().url().max(2048),
  events: z.array(z.string().trim().min(1).max(64)).min(1).max(50),
  secret: z.string().trim().min(16).max(128).optional(),
  enabled: z.boolean().default(true),
  headers: z.record(z.string(), z.string().max(512)).default({}),
})

export const WebhookPatchSchema = WebhookInputSchema.partial()
