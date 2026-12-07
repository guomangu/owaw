import { randomUUID } from 'node:crypto'

import type { FormFieldDef, FormDef, SubmissionStatus, Submission, FormInput, SubmissionInput, FormStore } from './forms-types.js'
export type { FormFieldDef, FormDef, SubmissionStatus, Submission, FormInput, SubmissionInput, FormStore } from './forms-types.js'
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
        steps: input.steps ?? existing?.steps ?? [], contentMapping: input.contentMapping ?? existing?.contentMapping ?? null,
        accessPolicy: input.accessPolicy ?? existing?.accessPolicy ?? { submitRole: 'public', editOwn: false },
        moderationEnabled: input.moderationEnabled ?? existing?.moderationEnabled ?? false,
        updatedAt: new Date().toISOString(),
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      }
      forms.set(key(input.siteId, input.uid), form)
      return form
    },
    findFormByUid: async (siteId, uid) => forms.get(key(siteId, uid)) ?? null,
    listForms: async (siteId) => [...forms.values()].filter((f) => f.siteId === siteId),
    deleteForm: async (siteId, uid) => forms.delete(key(siteId, uid)),
    createSubmission: async (input) => {
      const now = new Date().toISOString()
      const sub: Submission = { id: randomUUID(), siteId: input.siteId, formId: input.formId, data: input.data, ip: input.ip ?? null, status: input.status ?? 'received', createdAt: now, updatedAt: now, computed: input.computed ?? {}, moderationStatus: input.moderationStatus ?? 'published', targetDocumentId: input.targetDocumentId ?? null, ownerUserId: input.ownerUserId ?? null, editTokenHash: input.editTokenHash ?? null }
      submissions.push(sub)
      return sub
    },
    updateSubmission: async (id, patch) => { const item = submissions.find((s) => s.id === id); if (!item) return null; Object.assign(item, patch, { updatedAt: new Date().toISOString() }); return item },
    findSubmissionById: async (id) => submissions.find((s) => s.id === id) ?? null,
    listSubmissions: async (siteId, formId, limit = 100) => submissions.filter((s) => s.siteId === siteId && (!formId || s.formId === formId)).slice(0, limit),
    listSubmissionsByOwner: async (siteId, ownerUserId, limit = 100) => submissions.filter((s) => s.siteId === siteId && s.ownerUserId === ownerUserId).slice(0, limit).map((s) => ({ ...s, formUid: [...forms.values()].find((f) => f.id === s.formId)?.uid })),
    deleteSubmission: async (id) => {
      const i = submissions.findIndex((s) => s.id === id)
      if (i < 0) return false
      submissions.splice(i, 1)
      return true
    },
  }
}
