import { and, desc, eq } from 'drizzle-orm'
import { getDb } from '../../../../db/client.js'
import { cmsForms, cmsFormSubmissions } from '../../../../db/schema/forms.js'
import type { FormDef, FormFieldDef, FormInput, FormStore, Submission, SubmissionInput, SubmissionStatus } from './forms-store.js'

const toForm = (row: typeof cmsForms.$inferSelect): FormDef => ({
  id: row.id,
  siteId: row.siteId ?? '',
  uid: row.uid,
  name: row.name,
  entityUid: row.entityUid,
  fields: (row.fields ?? []) as FormFieldDef[],
  honeypot: row.honeypot,
  status: row.status,
  createdAt: row.createdAt.toISOString(),
})

const toSub = (row: typeof cmsFormSubmissions.$inferSelect): Submission => ({
  id: row.id,
  siteId: row.siteId ?? '',
  formId: row.formId,
  data: (row.data ?? {}) as Record<string, unknown>,
  ip: row.ip,
  status: row.status as SubmissionStatus,
  createdAt: row.createdAt.toISOString(),
})

/** FormStore Drizzle/Postgres (tables cms_forms / cms_form_submissions, migration 0016). */
export function createDrizzleFormStore(): FormStore {
  const db = () => getDb()
  return {
    upsertForm: async (input) => {
      const [row] = await db()
        .insert(cmsForms)
        .values({ siteId: input.siteId, uid: input.uid, name: input.name, entityUid: input.entityUid ?? null, fields: input.fields ?? [], honeypot: input.honeypot ?? 'website', status: input.status ?? 'published' })
        .onConflictDoUpdate({ target: [cmsForms.siteId, cmsForms.uid], set: { name: input.name, entityUid: input.entityUid ?? null, fields: input.fields ?? [], honeypot: input.honeypot ?? 'website', status: input.status ?? 'published' } })
        .returning()
      return toForm(row)
    },
    findFormByUid: async (siteId, uid) => {
      const [row] = await db().select().from(cmsForms).where(eq(cmsForms.uid, uid)).limit(1)
      return row && row.siteId === siteId ? toForm(row) : null
    },
    listForms: async (siteId) => (await db().select().from(cmsForms).where(eq(cmsForms.siteId, siteId))).map(toForm),
    deleteForm: async (siteId, uid) => (await db().delete(cmsForms).where(and(eq(cmsForms.siteId, siteId), eq(cmsForms.uid, uid))).returning({ id: cmsForms.id })).length === 1,
    createSubmission: async (input: SubmissionInput) => {
      const [row] = await db().insert(cmsFormSubmissions).values({ siteId: input.siteId, formId: input.formId, data: input.data, ip: input.ip ?? null, status: input.status ?? 'received' }).returning()
      return toSub(row)
    },
    listSubmissions: async (siteId, formId, limit = 100) => {
      const rows = await db().select().from(cmsFormSubmissions).orderBy(desc(cmsFormSubmissions.createdAt)).limit(limit)
      return rows.filter((r) => r.siteId === siteId && (!formId || r.formId === formId)).map(toSub)
    },
    deleteSubmission: async (id) => (await db().delete(cmsFormSubmissions).where(eq(cmsFormSubmissions.id, id)).returning({ id: cmsFormSubmissions.id })).length === 1,
  }
}
