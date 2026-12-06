import { cmsGet, cmsSend } from './client-base';

export interface FormFieldDef {
  name: string;
  label: string;
  type: string;
  required?: boolean;
}

export interface FormDef {
  id: string;
  siteId: string;
  uid: string;
  name: string;
  entityUid: string | null;
  fields: FormFieldDef[];
  status: string;
  createdAt: string;
}

export interface FormSubmission {
  id: string;
  siteId: string;
  formId: string;
  data: Record<string, unknown>;
  ip: string | null;
  status: string;
  createdAt: string;
}

/** Client du plugin forms (D12) : admin (CRUD formulaires/soumissions) + soumission publique. */
export const cmsForms = {
  list(siteSlug: string, signal?: AbortSignal): Promise<{ items: FormDef[] }> {
    return cmsGet(`/api/v1/admin/sites/${siteSlug}/forms`, signal);
  },
  create(siteSlug: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<FormDef> {
    return cmsSend('POST', `/api/v1/admin/sites/${siteSlug}/forms`, body, signal);
  },
  remove(siteSlug: string, uid: string, signal?: AbortSignal): Promise<{ deleted: boolean }> {
    return cmsSend('DELETE', `/api/v1/admin/sites/${siteSlug}/forms/${encodeURIComponent(uid)}`, undefined, signal);
  },
  submissions(siteSlug: string, uid: string, signal?: AbortSignal): Promise<{ items: FormSubmission[] }> {
    return cmsGet(`/api/v1/admin/sites/${siteSlug}/forms/${encodeURIComponent(uid)}/submissions`, signal);
  },
  deleteSubmission(siteSlug: string, id: string, signal?: AbortSignal): Promise<{ deleted: boolean }> {
    return cmsSend('DELETE', `/api/v1/admin/sites/${siteSlug}/submissions/${encodeURIComponent(id)}`, undefined, signal);
  },
  submitPublic(siteSlug: string, formUid: string, data: Record<string, unknown>, signal?: AbortSignal): Promise<{ ok: boolean; id?: string; status: string }> {
    return cmsSend('POST', `/api/v1/forms/${siteSlug}/${encodeURIComponent(formUid)}/submissions`, { data }, signal);
  },
};
