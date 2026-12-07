import { API_BASE_URL, cmsGet, cmsSend } from './client-base';
export type FormCondition = { field: string; op: 'eq' | 'ne' | 'gt' | 'lt' | 'contains' | 'notEmpty' | 'in'; value?: unknown };
export interface FormFieldDef { name: string; label: string; type: string; required?: boolean; stepId?: string; showIf?: FormCondition; requiredIf?: FormCondition; formula?: string; computed?: boolean; subFields?: FormFieldDef[]; options?: string[] }
export interface FormDef {
  id: string; siteId: string; uid: string; name: string; entityUid: string | null; fields: FormFieldDef[]; status: string; createdAt: string;
  steps?: { id: string; label: string; fields?: string[]; condition?: FormCondition }[]; contentMapping?: { enabled?: boolean; entityUid?: string; mode?: string; targetStatus?: string; fields?: Record<string, string | { entityField: string; source?: string }> };
  accessPolicy?: Record<string, unknown>; moderationEnabled?: boolean; computed?: Record<string, string>;
}
export interface FormSubmission { id: string; siteId: string; formId: string; data: Record<string, unknown>; ip: string | null; status: string; createdAt: string; computed?: Record<string, unknown>; targetDocumentId?: string | null; moderationStatus?: string; updatedAt?: string }
export type FormModerationStatus = 'draft' | 'pending' | 'published' | 'rejected';
export const cmsForms = {
  list: (siteSlug: string, signal?: AbortSignal): Promise<{ items: FormDef[] }> => cmsGet(`/api/v1/admin/sites/${siteSlug}/forms`, signal),
  getPublic: (siteSlug: string, formUid: string, signal?: AbortSignal): Promise<FormDef> => cmsGet(`/api/v1/forms/${siteSlug}/${encodeURIComponent(formUid)}`, signal),
  create: (siteSlug: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<FormDef> => cmsSend('POST', `/api/v1/admin/sites/${siteSlug}/forms`, body, signal),
  update: (siteSlug: string, uid: string, patch: Partial<FormDef>): Promise<FormDef> => cmsSend('PATCH', `/api/v1/admin/sites/${siteSlug}/forms/${encodeURIComponent(uid)}`, patch),
  duplicate: (siteSlug: string, uid: string, body: Record<string, unknown> = {}): Promise<FormDef> => cmsSend('POST', `/api/v1/admin/sites/${siteSlug}/forms/${encodeURIComponent(uid)}/duplicate`, body),
  remove: (siteSlug: string, uid: string, signal?: AbortSignal): Promise<{ deleted: boolean }> => cmsSend('DELETE', `/api/v1/admin/sites/${siteSlug}/forms/${encodeURIComponent(uid)}`, undefined, signal),
  submissions: (siteSlug: string, uid: string, signal?: AbortSignal, moderationStatus?: FormModerationStatus): Promise<{ items: FormSubmission[] }> => cmsGet(`/api/v1/admin/sites/${siteSlug}/forms/${encodeURIComponent(uid)}/submissions${moderationStatus ? `?moderationStatus=${encodeURIComponent(moderationStatus)}` : ''}`, signal),
  deleteSubmission: (siteSlug: string, id: string, signal?: AbortSignal): Promise<{ deleted: boolean }> => cmsSend('DELETE', `/api/v1/admin/sites/${siteSlug}/submissions/${encodeURIComponent(id)}`, undefined, signal),
  submitPublic: (siteSlug: string, formUid: string, data: Record<string, unknown>, signal?: AbortSignal, opts?: { draft?: boolean }): Promise<{ ok: boolean; id?: string; status: string; moderationStatus?: string; computed?: Record<string, unknown>; targetDocumentId?: string | null; editToken?: string }> => cmsSend('POST', `/api/v1/forms/${siteSlug}/${encodeURIComponent(formUid)}/submissions`, { data, ...opts }, signal),
  updateSubmissionPublic: (siteSlug: string, formUid: string, id: string, body: Record<string, unknown>, editToken?: string, signal?: AbortSignal) => cmsSend<{ ok: boolean; id: string; status: string; targetDocumentId?: string | null; editToken?: string; moderationStatus?: string }>('PATCH', `/api/v1/forms/${siteSlug}/${encodeURIComponent(formUid)}/submissions/${encodeURIComponent(id)}`, body, signal, editToken ? { 'x-edit-token': editToken } : undefined),
  moderateSubmission: (siteSlug: string, id: string, status: FormModerationStatus, note?: string, signal?: AbortSignal): Promise<{ ok: boolean; id: string; status: string; moderationStatus: FormModerationStatus; computed: Record<string, unknown>; targetDocumentId: string | null }> => cmsSend('POST', `/api/v1/admin/sites/${siteSlug}/submissions/${encodeURIComponent(id)}/moderate`, { status, note }, signal),
  bulkModerateSubmissions: (siteSlug: string, ids: string[], status: FormModerationStatus, note?: string) => cmsSend<{ updatedCount: number; ids: string[]; status: FormModerationStatus }>('POST', `/api/v1/admin/sites/${siteSlug}/submissions/bulk-moderate`, { ids, status, note }),
  exportSubmissions: async (siteSlug: string, uid: string, format = 'csv', moderationStatus?: FormModerationStatus): Promise<string> => {
    const query = new URLSearchParams({ format });
    if (moderationStatus) query.set('moderationStatus', moderationStatus);
    const response = await fetch(`${API_BASE_URL}/api/v1/admin/sites/${siteSlug}/forms/${encodeURIComponent(uid)}/submissions/export?${query}`, { credentials: 'include', headers: { accept: 'text/csv' } });
    if (!response.ok) throw new Error(`Export impossible (${response.status}).`);
    return response.text();
  },
  exportSchema: (siteSlug: string, uid: string): Promise<Record<string, unknown>> => cmsGet(`/api/v1/admin/sites/${siteSlug}/forms/${encodeURIComponent(uid)}/export`),
  stats: (siteSlug: string, uid: string) => cmsGet<{ totalSubmissions: number; byModerationStatus: Record<string, number>; numericFields: Record<string, { count: number; sum: number; avg: number; min: number; max: number }> }>(`/api/v1/admin/sites/${encodeURIComponent(siteSlug)}/forms/${encodeURIComponent(uid)}/stats`),
  listAllSubmissions: (siteSlug: string, moderationStatus?: FormModerationStatus, signal?: AbortSignal, opts?: { q?: string; formUid?: string }) => {
    const params = new URLSearchParams(); if (moderationStatus) params.set('moderationStatus', moderationStatus); if (opts?.q) params.set('q', opts.q); if (opts?.formUid) params.set('formUid', opts.formUid);
    return cmsGet<{ items: (FormSubmission & { formUid: string; formName?: string })[] }>(`/api/v1/admin/sites/${siteSlug}/submissions${params.size ? `?${params}` : ''}`, signal);
  },
  reorder: (siteSlug: string, uid: string, body: { fieldNames?: string[]; stepIds?: string[] }) => cmsSend<FormDef>('PATCH', `/api/v1/admin/sites/${siteSlug}/forms/${encodeURIComponent(uid)}/reorder`, body),
  importSchema: async (siteSlug: string, schema: unknown): Promise<FormDef> => {
    const result = await cmsSend<{ form: FormDef; imported: boolean }>('POST', `/api/v1/admin/sites/${siteSlug}/forms/import`, schema);
    return result.form;
  },
};
