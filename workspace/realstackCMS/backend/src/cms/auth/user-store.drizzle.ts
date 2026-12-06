import { eq } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsInvitations, cmsSessions, cmsUsers } from '../../db/schema.js'
import { ApiError } from '../../lib/errors.js'
import { invitationToDef, rolePermissions, sessionToDef, userToDef } from './user-mappers.js'
import type { CreateSessionInput, CreateUserInput, RotateSessionInput, UserStore } from './user-store.js'

/** Implémentation Drizzle/Postgres : utilisateurs, sessions, invitations (membres dans member-store.drizzle.ts). */
export function createDrizzleUserStore(): UserStore {
  const db = () => getDb()
  return {
    createUser: async (input: CreateUserInput) => {
      try {
        const [row] = await db()
          .insert(cmsUsers)
          .values({ email: input.email, displayName: input.displayName, passwordHash: input.passwordHash ?? null, pinHash: null, magicTokenHash: null, roleSlug: input.roleSlug ?? 'viewer' })
          .returning()
        return userToDef(row)
      } catch (error) {
        throw new ApiError(409, 'USER_CONFLICT', `Email déjà utilisé : ${input.email}.`, error)
      }
    },
    findUserByEmail: async (email) => {
      const [row] = await db().select().from(cmsUsers).where(eq(cmsUsers.email, email)).limit(1)
      return row ? (userToDef(row, true) as never) : null
    },
    findUserById: async (id) => {
      const [row] = await db().select().from(cmsUsers).where(eq(cmsUsers.id, id)).limit(1)
      return row ? userToDef(row) : null
    },
    listUsers: async () => (await db().select().from(cmsUsers).where(eq(cmsUsers.accountStatus, 'ACTIVE'))).map((r) => userToDef(r)),
    countUsers: async () => (await db().select().from(cmsUsers)).length,
    findRolePermissions: (slug) => rolePermissions(db, slug),
    createSession: async (input: CreateSessionInput) => {
      const [row] = await db()
        .insert(cmsSessions)
        .values({ userId: input.userId, accessTokenHash: input.accessTokenHash, refreshTokenHash: input.refreshTokenHash, expiresAt: input.expiresAt, refreshExpiresAt: input.refreshExpiresAt, userAgent: input.userAgent ?? null, ip: input.ip ?? null })
        .returning()
      return sessionToDef(row)
    },
    findSessionByAccessHash: async (hash) => {
      const [row] = await db().select().from(cmsSessions).where(eq(cmsSessions.accessTokenHash, hash)).limit(1)
      if (!row) return null
      const user = await db().select().from(cmsUsers).where(eq(cmsUsers.id, row.userId)).limit(1)
      return { ...sessionToDef(row), user: user[0] ? userToDef(user[0]) : (null as never) }
    },
    findSessionByRefreshHash: async (hash) => {
      const [row] = await db().select().from(cmsSessions).where(eq(cmsSessions.refreshTokenHash, hash)).limit(1)
      if (!row) return null
      const user = await db().select().from(cmsUsers).where(eq(cmsUsers.id, row.userId)).limit(1)
      return { ...sessionToDef(row), user: user[0] ? userToDef(user[0]) : (null as never) }
    },
    rotateSession: async (input: RotateSessionInput) => {
      const [row] = await db()
        .update(cmsSessions)
        .set({ accessTokenHash: input.accessTokenHash, refreshTokenHash: input.refreshTokenHash, expiresAt: input.expiresAt, refreshExpiresAt: input.refreshExpiresAt })
        .where(eq(cmsSessions.id, input.id))
        .returning()
      if (!row) throw new ApiError(404, 'SESSION_NOT_FOUND', 'Session introuvable.')
      return sessionToDef(row)
    },
    revokeSession: async (id) => {
      await db().update(cmsSessions).set({ revokedAt: new Date() }).where(eq(cmsSessions.id, id))
    },
    revokeUserSessions: async (userId) => {
      await db().update(cmsSessions).set({ revokedAt: new Date() }).where(eq(cmsSessions.userId, userId))
    },
    createInvitation: async (input) => {
      const [row] = await db()
        .insert(cmsInvitations)
        .values({ email: input.email, siteId: input.siteId, roleSlug: input.roleSlug, tokenHash: input.tokenHash, expiresAt: input.expiresAt })
        .returning()
      return invitationToDef(row)
    },
    findInvitationByTokenHash: async (hash) => {
      const [row] = await db().select().from(cmsInvitations).where(eq(cmsInvitations.tokenHash, hash)).limit(1)
      return row ? invitationToDef(row) : null
    },
    markInvitationAccepted: async (id) => {
      await db().update(cmsInvitations).set({ acceptedAt: new Date() }).where(eq(cmsInvitations.id, id))
    },
  }
}
