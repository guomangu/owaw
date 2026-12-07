import { and, desc, eq } from 'drizzle-orm'
import { getDb } from '../../../../db/client.js'
import { cmsForms, cmsFormSubmissions } from '../../../../db/schema/forms.js'
import type { FormDef, FormFieldDef, FormInput, FormStore, Submission, SubmissionInput, SubmissionStatus } from './forms-store.js'

export const hydrateForm = (row: typeof cmsForms.$inferSelect): FormDef => ({
  id: row.id,
  siteId: row.siteId ?? '',
  uid: row.uid,
  name: row.name,
  entityUid: row.entityUid,
  fields: (row.fields ?? []) as FormFieldDef[],
  honeypot: row.honeypot,
  status: row.status,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(), steps: (row.steps ?? []) as unknown[], contentMapping: row.contentMapping,
  accessPolicy: row.accessPolicy, moderationEnabled: row.moderationEnabled,
})

export const hydrateSubmission = (row: typeof cmsFormSubmissions.$inferSelect): Submission => ({
  id: row.id,
  siteId: row.siteId ?? '',
  formId: row.formId,
  data: (row.data ?? {}) as Record<string, unknown>,
  ip: row.ip,
  status: row.status as SubmissionStatus,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(), computed: (row.computed ?? {}) as Record<string, unknown>,
  targetDocumentId: row.targetDocumentId, moderationStatus: row.moderationStatus,
  ownerUserId: row.ownerUserId, editTokenHash: row.editTokenHash,
})

/** FormStore Drizzle/Postgres (tables cms_forms / cms_form_submissions, migration 0016). */
export function createDrizzleFormStore(): FormStore {
  const db = () => getDb()
  return {
    upsertForm: async (input) => {
      const [row] = await db()
        .insert(cmsForms)
        .values({ siteId: input.siteId, uid: input.uid, name: input.name, entityUid: input.entityUid ?? null, fields: input.fields ?? [], steps: input.steps ?? [], contentMapping: input.contentMapping ?? null, accessPolicy: input.accessPolicy ?? { submitRole: 'public', editOwn: false }, moderationEnabled: input.moderationEnabled ?? false, honeypot: input.honeypot ?? 'website', status: input.status ?? 'published', updatedAt: new Date() })
        .onConflictDoUpdate({ target: [cmsForms.siteId, cmsForms.uid], set: { name: input.name, entityUid: input.entityUid ?? null, fields: input.fields ?? [], steps: input.steps ?? [], contentMapping: input.contentMapping ?? null, accessPolicy: input.accessPolicy ?? { submitRole: 'public', editOwn: false }, moderationEnabled: input.moderationEnabled ?? false, honeypot: input.honeypot ?? 'website', status: input.status ?? 'published', updatedAt: new Date() } })
        .returning()
      return hydrateForm(row)
    },
    findFormByUid: async (siteId, uid) => {
      const [row] = await db().select().from(cmsForms).where(and(eq(cmsForms.siteId, siteId), eq(cmsForms.uid, uid))).limit(1)
      return row ? hydrateForm(row) : null
    },
    listForms: async (siteId) => (await db().select().from(cmsForms).where(eq(cmsForms.siteId, siteId))).map(hydrateForm),
    deleteForm: async (siteId, uid) => (await db().delete(cmsForms).where(and(eq(cmsForms.siteId, siteId), eq(cmsForms.uid, uid))).returning({ id: cmsForms.id })).length === 1,
    createSubmission: async (input: SubmissionInput) => {
      const [row] = await db().insert(cmsFormSubmissions).values({ siteId: input.siteId, formId: input.formId, data: input.data, ip: input.ip ?? null, status: input.status ?? 'received', computed: input.computed ?? {}, targetDocumentId: input.targetDocumentId ?? null, moderationStatus: input.moderationStatus ?? 'published', ownerUserId: input.ownerUserId ?? null, editTokenHash: input.editTokenHash ?? null }).returning()
      return hydrateSubmission(row)
    },
    updateSubmission: async (id, patch) => {
      const [row] = await db().update(cmsFormSubmissions).set({ data: patch.data, computed: patch.computed, targetDocumentId: patch.targetDocumentId, moderationStatus: patch.moderationStatus, ownerUserId: patch.ownerUserId, editTokenHash: patch.editTokenHash, updatedAt: new Date() }).where(eq(cmsFormSubmissions.id, id)).returning()
      return row ? hydrateSubmission(row) : null
    },
    findSubmissionById: async (id) => { const [row] = await db().select().from(cmsFormSubmissions).where(eq(cmsFormSubmissions.id, id)).limit(1); return row ? hydrateSubmission(row) : null },
    listSubmissions: async (siteId, formId, limit = 100) => {
      const rows = await db().select().from(cmsFormSubmissions).orderBy(desc(cmsFormSubmissions.createdAt)).limit(limit)
      return rows.filter((r) => r.siteId === siteId && (!formId || r.formId === formId)).map(hydrateSubmission)
    },
    listSubmissionsByOwner: async (siteId, ownerUserId, limit = 100) => {
      const rows = await db().select().from(cmsFormSubmissions).where(and(eq(cmsFormSubmissions.siteId, siteId), eq(cmsFormSubmissions.ownerUserId, ownerUserId))).orderBy(desc(cmsFormSubmissions.createdAt)).limit(limit)
      const forms = await db().select().from(cmsForms).where(eq(cmsForms.siteId, siteId))
      return rows.map((row) => ({ ...hydrateSubmission(row), formUid: forms.find((form) => form.id === row.formId)?.uid }))
    },
    deleteSubmission: async (id) => (await db().delete(cmsFormSubmissions).where(eq(cmsFormSubmissions.id, id)).returning({ id: cmsFormSubmissions.id })).length === 1,
  }
}
