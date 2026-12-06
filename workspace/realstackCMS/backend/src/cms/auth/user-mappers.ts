import { cmsInvitations, cmsRoles, cmsSessions, cmsSiteMembers, cmsUsers } from '../../db/schema.js'
import type { InvitationDef, MemberDef, SessionDef, UserDef } from './user-store.js'

export function userToDef(row: typeof cmsUsers.$inferSelect, withPassword = false): UserDef & { passwordHash?: string | null } {
  return {
    id: String(row.id),
    email: row.email,
    displayName: row.displayName,
    roleSlug: row.roleSlug,
    accountStatus: row.accountStatus,
    hasPassword: Boolean(row.passwordHash),
    ...(withPassword ? { passwordHash: row.passwordHash } : {}),
    createdAt: new Date(row.createdAt).toISOString(),
  }
}

export function sessionToDef(row: typeof cmsSessions.$inferSelect): SessionDef {
  return {
    id: String(row.id),
    userId: String(row.userId),
    accessTokenHash: row.accessTokenHash,
    refreshTokenHash: row.refreshTokenHash,
    userAgent: row.userAgent,
    ip: row.ip,
    expiresAt: new Date(row.expiresAt).toISOString(),
    refreshExpiresAt: new Date(row.refreshExpiresAt).toISOString(),
    revokedAt: row.revokedAt ? new Date(row.revokedAt).toISOString() : null,
  }
}

export function invitationToDef(row: typeof cmsInvitations.$inferSelect): InvitationDef {
  return {
    id: String(row.id),
    email: row.email,
    siteId: row.siteId ? String(row.siteId) : null,
    roleSlug: row.roleSlug,
    expiresAt: new Date(row.expiresAt).toISOString(),
    acceptedAt: row.acceptedAt ? new Date(row.acceptedAt).toISOString() : null,
  }
}

export function memberToDef(row: typeof cmsSiteMembers.$inferSelect): MemberDef {
  return {
    id: String(row.id),
    userId: String(row.userId),
    siteId: String(row.siteId),
    roleSlug: row.roleSlug,
    rowRules: (row.rowRules ?? {}) as Record<string, unknown>,
    fieldRules: (row.fieldRules ?? {}) as Record<string, unknown>,
  }
}

import type { getDb } from '../../db/client.js'

export async function rolePermissions(db: () => ReturnType<typeof getDb>, slug: string): Promise<string[]> {
  const { eq } = await import('drizzle-orm')
  const [row] = await db().select().from(cmsRoles).where(eq(cmsRoles.slug, slug)).limit(1)
  return row && Array.isArray(row.permissions) ? (row.permissions as string[]) : []
}
