import { randomUUID } from 'node:crypto'

export interface FormFieldDef {
  name: string
  label: string
  type: string
  required?: boolean
}

export interface FormDef {
  id: string
  siteId: string
  uid: string
  name: string
  entityUid: string | null
  fields: FormFieldDef[]
  honeypot: string
  status: string
  createdAt: string
}

export type SubmissionStatus = 'received' | 'spam'

export interface Submission {
  id: string
  siteId: string
  formId: string
  data: Record<string, unknown>
  ip: string | null
  status: SubmissionStatus
  createdAt: string
}

export interface FormInput {
  siteId: string
  uid: string
  name: string
  entityUid?: string | null
  fields?: FormFieldDef[]
  honeypot?: string
  status?: string
}

export interface SubmissionInput {
  siteId: string
  formId: string
  data: Record<string, unknown>
  ip?: string | null
  status?: SubmissionStatus
}
/** Port de persistance des formulaires + soumissions (mémoire en test, Drizzle en prod). */
export interface FormStore {
  upsertForm: (input: FormInput) => Promise<FormDef>
  findFormByUid: (siteId: string, uid: string) => Promise<FormDef | null>
  listForms: (siteId: string) => Promise<FormDef[]>
  deleteForm: (siteId: string, uid: string) => Promise<boolean>
  createSubmission: (input: SubmissionInput) => Promise<Submission>
  listSubmissions: (siteId: string, formId?: string, limit?: number) => Promise<Submission[]>
  deleteSubmission: (id: string) => Promise<boolean>
}

/** FormStore mémoire (tests). */
export function createMemoryFormStore(): FormStore {
  const forms = new Map<string, FormDef>()
  const submissions: Submission[] = []
  const key = (siteId: string, uid: string) => `${siteId}:${uid}`
  return {
    upsertForm: async (input) => {
      const existing = forms.get(key(input.siteId, input.uid))
      const form: FormDef = {
        id: existing?.id ?? randomUUID(),
        siteId: input.siteId,
        uid: input.uid,
        name: input.name,
        entityUid: input.entityUid ?? existing?.entityUid ?? null,
        fields: input.fields ?? existing?.fields ?? [],
        honeypot: input.honeypot ?? existing?.honeypot ?? 'website',
        status: input.status ?? existing?.status ?? 'published',
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      }
      forms.set(key(input.siteId, input.uid), form)
      return form
    },
    findFormByUid: async (siteId, uid) => forms.get(key(siteId, uid)) ?? null,
    listForms: async (siteId) => [...forms.values()].filter((f) => f.siteId === siteId),
    deleteForm: async (siteId, uid) => forms.delete(key(siteId, uid)),
    createSubmission: async (input) => {
      const sub: Submission = { id: randomUUID(), siteId: input.siteId, formId: input.formId, data: input.data, ip: input.ip ?? null, status: input.status ?? 'received', createdAt: new Date().toISOString() }
      submissions.push(sub)
      return sub
    },
    listSubmissions: async (siteId, formId, limit = 100) => submissions.filter((s) => s.siteId === siteId && (!formId || s.formId === formId)).slice(0, limit),
    deleteSubmission: async (id) => {
      const i = submissions.findIndex((s) => s.id === id)
      if (i < 0) return false
      submissions.splice(i, 1)
      return true
    },
  }
}
