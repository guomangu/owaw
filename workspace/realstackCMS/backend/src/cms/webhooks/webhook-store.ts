import type { DeliveryDef, WebhookDef } from './webhook.types.js'

export interface WebhookInput {
  name: string
  url: string
  events: string[]
  secret: string
  enabled: boolean
  headers: Record<string, string>
}

export type WebhookPatch = Partial<WebhookInput>

export interface DeliveryInput {
  webhookId: string
  eventType: string
  payload: Record<string, unknown>
  statusCode: number | null
  latencyMs: number | null
  attempt: number
  delivered: boolean
  error: string | null
}

/** Port d'accès aux webhooks et à leur historique de livraisons. */
export interface WebhookStore {
  listBySite: (siteId: string) => Promise<WebhookDef[]>
  listEnabledBySite: (siteId: string) => Promise<WebhookDef[]>
  findById: (id: string) => Promise<WebhookDef | null>
  create: (siteId: string, input: WebhookInput) => Promise<WebhookDef>
  update: (id: string, patch: WebhookPatch) => Promise<WebhookDef>
  delete: (id: string) => Promise<void>
  recordDelivery: (input: DeliveryInput) => Promise<DeliveryDef>
  listDeliveries: (webhookId: string, limit?: number) => Promise<DeliveryDef[]>
}
