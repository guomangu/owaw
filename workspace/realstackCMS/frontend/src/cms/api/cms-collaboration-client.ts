import { cmsGet, cmsSend } from './client-base';

export interface DocumentLock {
  id: string;
  docRowId: string;
  userId: string;
  displayName: string;
  expiresAt: string;
  createdAt: string;
}

export interface FieldDiff {
  field: string;
  revA: unknown;
  revB: unknown;
  changed: boolean;
}

export interface Revision {
  id: string;
  docRowId: string;
  version: number;
  status: string;
  data: Record<string, unknown>;
  createdAt: string;
}

/** Client collaboration : verrous souples, présence, workflow, révisions (diff/restauration/rollback). */
export const cmsCollab = {
  base: (siteSlug: string, entityUid: string, docId: string) => `/api/v1/cms/${siteSlug}/${entityUid}/${docId}`,
  acquireLock: (siteSlug: string, entityUid: string, docId: string, ttlSec?: number, signal?: AbortSignal) =>
    cmsSend<DocumentLock>('POST', `${cmsCollab.base(siteSlug, entityUid, docId)}/lock`, ttlSec ? { ttlSec } : {}, signal),
  heartbeatLock: (siteSlug: string, entityUid: string, docId: string, ttlSec?: number, signal?: AbortSignal) =>
    cmsSend<DocumentLock>('POST', `${cmsCollab.base(siteSlug, entityUid, docId)}/lock/heartbeat`, ttlSec ? { ttlSec } : {}, signal),
  releaseLock: (siteSlug: string, entityUid: string, docId: string, signal?: AbortSignal) =>
    cmsSend<{ released: boolean }>('DELETE', `${cmsCollab.base(siteSlug, entityUid, docId)}/lock`, undefined, signal),
  presence: (siteSlug: string, signal?: AbortSignal) =>
    cmsGet<{ locks: DocumentLock[] }>(`/api/v1/collaboration/${siteSlug}/presence`, signal),
  transition: (siteSlug: string, entityUid: string, docId: string, to: string, signal?: AbortSignal) =>
    cmsSend('POST', `${cmsCollab.base(siteSlug, entityUid, docId)}/transition`, { to }, signal),
  listRevisions: (siteSlug: string, entityUid: string, docId: string, signal?: AbortSignal) =>
    cmsGet<{ items: Revision[] }>(`${cmsCollab.base(siteSlug, entityUid, docId)}/revisions`, signal),
  diffRevisions: (siteSlug: string, entityUid: string, docId: string, revA: number, revB: number, signal?: AbortSignal) =>
    cmsGet<{ revA: number; revB: number; changed: number; fields: FieldDiff[] }>(
      `${cmsCollab.base(siteSlug, entityUid, docId)}/revisions/${revA}/diff/${revB}`,
      signal
    ),
  restoreRevision: (siteSlug: string, entityUid: string, docId: string, rev: number, fields?: string[], signal?: AbortSignal) =>
    cmsSend('POST', `${cmsCollab.base(siteSlug, entityUid, docId)}/revisions/${rev}/restore`, fields ? { fields } : {}, signal),
  rollbackRevision: (siteSlug: string, entityUid: string, docId: string, version: number, signal?: AbortSignal) =>
    cmsSend('POST', `${cmsCollab.base(siteSlug, entityUid, docId)}/revisions/${version}/rollback`, {}, signal),
};
