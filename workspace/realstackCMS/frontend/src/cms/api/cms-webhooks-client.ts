import { cmsGet, cmsSend } from './client-base';

export interface Webhook {
  id: string;
  siteId: string;
  url: string;
  events: string[];
  active: boolean;
  createdAt: string;
}

export interface DlqItem { id: string; webhook?: string; target?: string; status: string; error?: string | null; lastError?: string | null; attempts: number }

export interface WebhookDelivery {
  id: string;
  webhookId: string;
  status: string;
  attempts: number;
  lastError: string | null;
  deliveredAt: string | null;
  createdAt: string;
}

/** Client webhooks signés (HMAC) : abonnements, test d'envoi, historique des livraisons. */
export const cmsWebhooks = {
  list: (siteSlug: string, signal?: AbortSignal) =>
    cmsGet<{ items: Webhook[] }>(`/api/v1/admin/sites/${siteSlug}/webhooks`, signal),
  create: (siteSlug: string, body: { url: string; events: string[]; secret?: string }, signal?: AbortSignal) =>
    cmsSend<Webhook>('POST', `/api/v1/admin/sites/${siteSlug}/webhooks`, body, signal),
  patch: (siteSlug: string, id: string, body: Partial<{ url: string; events: string[]; active: boolean }>, signal?: AbortSignal) =>
    cmsSend<Webhook>('PATCH', `/api/v1/admin/sites/${siteSlug}/webhooks/${id}`, body, signal),
  remove: (siteSlug: string, id: string, signal?: AbortSignal) =>
    cmsSend('DELETE', `/api/v1/admin/sites/${siteSlug}/webhooks/${id}`, undefined, signal),
  test: (siteSlug: string, id: string, signal?: AbortSignal) =>
    cmsSend('POST', `/api/v1/admin/sites/${siteSlug}/webhooks/${id}/test`, {}, signal),
  listDlq: (siteSlug: string, status?: string) => cmsGet<{ items: DlqItem[] }>(`/api/v1/admin/sites/${siteSlug}/dlq${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  replayDlq: (siteSlug: string, id: string) => cmsSend('POST', `/api/v1/admin/sites/${siteSlug}/dlq/${encodeURIComponent(id)}/replay`, {}),
  replayAllDlq: (siteSlug: string) => cmsSend('POST', `/api/v1/admin/sites/${siteSlug}/dlq/replay-all`, {}),
  deleteDlq: (siteSlug: string, id: string) => cmsSend('DELETE', `/api/v1/admin/sites/${siteSlug}/dlq/${encodeURIComponent(id)}`),
  deliveries: (siteSlug: string, id: string, signal?: AbortSignal) =>
    cmsGet<{ items: WebhookDelivery[] }>(`/api/v1/admin/sites/${siteSlug}/webhooks/${id}/deliveries`, signal),
};
