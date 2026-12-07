import { cmsGet, cmsSend } from './client-base';
export type FormCondition = { field: string; op: 'eq' | 'ne' | 'gt' | 'lt' | 'contains' | 'notEmpty' | 'in'; value?: unknown };
export interface FormFieldDef { name: string; label: string; type: string; required?: boolean; showIf?: FormCondition; requiredIf?: FormCondition; formula?: string; computed?: boolean; subFields?: FormFieldDef[]; options?: string[] }
export interface FormDef {
  id: string; siteId: string; uid: string; name: string; entityUid: string | null; fields: FormFieldDef[]; status: string; createdAt: string;
  steps?: { id: string; label: string; fields?: string[] }[]; contentMapping?: { enabled?: boolean; entityUid?: string; mode?: string; targetStatus?: string; fields?: Record<string, string | { entityField: string; source?: string }> };
  accessPolicy?: Record<string, unknown>; moderationEnabled?: boolean; computed?: Record<string, string>;
}
export interface FormSubmission { id: string; siteId: string; formId: string; data: Record<string, unknown>; ip: string | null; status: string; createdAt: string; computed?: Record<string, unknown>; targetDocumentId?: string | null; moderationStatus?: string; updatedAt?: string }
export const cmsForms = {
  list: (siteSlug: string, signal?: AbortSignal): Promise<{ items: FormDef[] }> => cmsGet(`/api/v1/admin/sites/${siteSlug}/forms`, signal),
  getPublic: (siteSlug: string, formUid: string, signal?: AbortSignal): Promise<FormDef> => cmsGet(`/api/v1/forms/${siteSlug}/${encodeURIComponent(formUid)}`, signal),
  create: (siteSlug: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<FormDef> => cmsSend('POST', `/api/v1/admin/sites/${siteSlug}/forms`, body, signal),
  update: (siteSlug: string, uid: string, patch: Partial<FormDef>): Promise<FormDef> => cmsSend('PATCH', `/api/v1/admin/sites/${siteSlug}/forms/${encodeURIComponent(uid)}`, patch),
  duplicate: (siteSlug: string, uid: string, body: Record<string, unknown> = {}): Promise<FormDef> => cmsSend('POST', `/api/v1/admin/sites/${siteSlug}/forms/${encodeURIComponent(uid)}/duplicate`, body),
  remove: (siteSlug: string, uid: string, signal?: AbortSignal): Promise<{ deleted: boolean }> => cmsSend('DELETE', `/api/v1/admin/sites/${siteSlug}/forms/${encodeURIComponent(uid)}`, undefined, signal),
  submissions: (siteSlug: string, uid: string, signal?: AbortSignal, moderationStatus?: string): Promise<{ items: FormSubmission[] }> => cmsGet(`/api/v1/admin/sites/${siteSlug}/forms/${encodeURIComponent(uid)}/submissions${moderationStatus ? `?moderationStatus=${encodeURIComponent(moderationStatus)}` : ''}`, signal),
  deleteSubmission: (siteSlug: string, id: string, signal?: AbortSignal): Promise<{ deleted: boolean }> => cmsSend('DELETE', `/api/v1/admin/sites/${siteSlug}/submissions/${encodeURIComponent(id)}`, undefined, signal),
  submitPublic: (siteSlug: string, formUid: string, data: Record<string, unknown>, signal?: AbortSignal, opts?: { draft?: boolean }): Promise<{ ok: boolean; id?: string; status: string; moderationStatus?: string; computed?: Record<string, unknown>; targetDocumentId?: string | null; editToken?: string }> => cmsSend('POST', `/api/v1/forms/${siteSlug}/${encodeURIComponent(formUid)}/submissions`, { data, ...opts }, signal),
  updateSubmissionPublic: (siteSlug: string, formUid: string, id: string, body: Record<string, unknown>, editToken?: string, signal?: AbortSignal) => cmsSend<{ ok: boolean; id: string; status: string; targetDocumentId?: string | null; editToken?: string; moderationStatus?: string }>('PATCH', `/api/v1/forms/${siteSlug}/${encodeURIComponent(formUid)}/submissions/${encodeURIComponent(id)}`, body, signal, editToken ? { 'x-edit-token': editToken } : undefined),
  moderateSubmission: (siteSlug: string, id: string, status: string, note?: string, signal?: AbortSignal) => cmsSend('POST', `/api/v1/admin/sites/${siteSlug}/submissions/${encodeURIComponent(id)}/moderate`, { status, note }, signal),
};
