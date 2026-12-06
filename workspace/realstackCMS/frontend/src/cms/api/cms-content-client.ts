import type { CmsDocument, CmsDocumentPage } from '../types';
import { cmsGet, cmsSend } from './client-base';

/** Client API contenu Strapi-like : /api/v1/cms/:site/:entity*. */
export const cmsContent = {
  list(siteSlug: string, entityUid: string, query: Record<string, unknown> = {}, signal?: AbortSignal): Promise<CmsDocumentPage> {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      params.set(key, typeof value === 'string' ? value : JSON.stringify(value));
    }
    return cmsGet(`/api/v1/cms/${siteSlug}/${entityUid}?${params.toString()}`, signal);
  },
  query(siteSlug: string, entityUid: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<CmsDocumentPage> {
    return cmsSend('POST', `/api/v1/cms/${siteSlug}/${entityUid}/query`, body, signal);
  },
  findOne(siteSlug: string, entityUid: string, idOrSlug: string, populate?: unknown, signal?: AbortSignal): Promise<CmsDocument> {
    const params = populate ? `?populate=${encodeURIComponent(JSON.stringify(populate))}` : '';
    return cmsGet(`/api/v1/cms/${siteSlug}/${entityUid}/${encodeURIComponent(idOrSlug)}${params}`, signal);
  },
  create(siteSlug: string, entityUid: string, body: Record<string, unknown>, signal?: AbortSignal, idempotencyKey?: string): Promise<CmsDocument> {
    return cmsSend('POST', `/api/v1/cms/${siteSlug}/${entityUid}`, body, signal, idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined);
  },
  update(siteSlug: string, entityUid: string, id: string, body: Record<string, unknown>, signal?: AbortSignal, idempotencyKey?: string): Promise<CmsDocument> {
    return cmsSend('PATCH', `/api/v1/cms/${siteSlug}/${entityUid}/${id}`, body, signal, idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined);
  },
  remove(siteSlug: string, entityUid: string, id: string, signal?: AbortSignal): Promise<{ id: string; deletedAt: string }> {
    return cmsSend('DELETE', `/api/v1/cms/${siteSlug}/${entityUid}/${id}`, undefined, signal);
  },
  publish(siteSlug: string, entityUid: string, id: string, scheduledAt?: string, signal?: AbortSignal): Promise<CmsDocument> {
    return cmsSend('POST', `/api/v1/cms/${siteSlug}/${entityUid}/${id}/publish`, scheduledAt ? { scheduledAt } : {}, signal);
  },
  unpublish: (site: string, uid: string, id: string) => cmsSend('POST', `/api/v1/cms/${site}/${uid}/${id}/unpublish`, {}),
  discardDraft: (site: string, uid: string, id: string) => cmsSend('POST', `/api/v1/cms/${site}/${uid}/${id}/discard-draft`, {}),
  clone: (site: string, uid: string, id: string) => cmsSend<CmsDocument>('POST', `/api/v1/cms/${site}/${uid}/${id}/clone`, {}),
  bulkPublish: (site: string, uid: string, ids: string[]) => cmsSend('POST', `/api/v1/cms/${site}/${uid}/bulk/publish`, { ids }),
  bulkUnpublish: (site: string, uid: string, ids: string[]) => cmsSend('POST', `/api/v1/cms/${site}/${uid}/bulk/unpublish`, { ids }),
  bulkDelete: (site: string, uid: string, ids: string[]) => cmsSend('POST', `/api/v1/cms/${site}/${uid}/bulk/delete`, { ids }),
  getSingle: (site: string, uid: string, signal?: AbortSignal) => cmsGet<CmsDocument>(`/api/v1/cms/${site}/single/${uid}`, signal),
  putSingle: (site: string, uid: string, body: Record<string, unknown>) => cmsSend<CmsDocument>('PUT', `/api/v1/cms/${site}/single/${uid}`, body),
  deleteSingle: (site: string, uid: string) => cmsSend('DELETE', `/api/v1/cms/${site}/single/${uid}`, undefined),
  transitionStage: (site: string, uid: string, id: string, stageId: string, assigneeId?: string) => cmsSend('POST', `/api/v1/cms/${site}/${uid}/${id}/workflow/stage`, { stageId, assigneeId }),
};
