import { and, eq } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsSiteMembers } from '../../db/schema.js'
import { ApiError } from '../../lib/errors.js'
import { memberToDef } from './user-mappers.js'
import type { MemberStore, UpsertMemberInput } from './member-store.js'

/** Implémentation Drizzle/Postgres du MemberStore (upsert idempotent user+site). */
export function createDrizzleMemberStore(): MemberStore {
  const db = () => getDb()
  return {
    upsertMember: async (input: UpsertMemberInput) => {
      const existing = await db()
        .select()
        .from(cmsSiteMembers)
        .where(and(eq(cmsSiteMembers.userId, input.userId), eq(cmsSiteMembers.siteId, input.siteId)))
        .limit(1)
      if (existing[0]) {
        const [row] = await db()
          .update(cmsSiteMembers)
          .set({ roleSlug: input.roleSlug, rowRules: input.rowRules, fieldRules: input.fieldRules })
          .where(eq(cmsSiteMembers.id, existing[0].id))
          .returning()
        return memberToDef(row)
      }
      const [row] = await db()
        .insert(cmsSiteMembers)
        .values({ userId: input.userId, siteId: input.siteId, roleSlug: input.roleSlug, rowRules: input.rowRules, fieldRules: input.fieldRules })
        .returning()
      return memberToDef(row)
    },
    findMember: async (userId, siteId) => {
      const [row] = await db()
        .select()
        .from(cmsSiteMembers)
        .where(and(eq(cmsSiteMembers.userId, userId), eq(cmsSiteMembers.siteId, siteId)))
        .limit(1)
      return row ? memberToDef(row) : null
    },
    listMembersBySite: async (siteId) =>
      (await db().select().from(cmsSiteMembers).where(eq(cmsSiteMembers.siteId, siteId))).map(memberToDef),
    deleteMember: async (id) => {
      const [row] = await db().delete(cmsSiteMembers).where(eq(cmsSiteMembers.id, id)).returning()
      if (!row) throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Membre introuvable.')
    },
  }
}
