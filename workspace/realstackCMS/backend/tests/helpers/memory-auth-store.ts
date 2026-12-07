import { randomUUID } from 'node:crypto'
import type { AuthStore, CreateSessionInput, CreateUserInput, InvitationDef, MemberDef, RotateSessionInput, SessionDef, UserDef } from '../../src/cms/auth/user-store.js'
import { ApiError } from '../../src/lib/errors.js'

const ROLE_PERMS: Record<string, string[]> = { admin: ['*'], architect: ['site:*', 'schema:*', 'content:*', 'ai:read'], editor: ['content:*'], reviewer: ['content:read', 'content:write'], viewer: ['content:read'] }
/** AuthStore en mémoire pour les tests (aucune DB). */
export function createMemoryAuthStore(): AuthStore & { users: UserDef[]; sessions: SessionDef[] } {
  const users: (UserDef & { passwordHash: string | null })[] = []
  const sessions: SessionDef[] = []
  const invitations: (InvitationDef & { tokenHash: string })[] = []
  const members: MemberDef[] = []
  const pub = (u: UserDef & { passwordHash: string | null }): UserDef => {
    const { passwordHash, ...rest } = u
    void passwordHash
    return rest
  }
  const store: AuthStore = {
    createUser: async (input: CreateUserInput) => {
      if (users.some((u) => u.email === input.email)) throw new ApiError(409, 'USER_CONFLICT', 'Email déjà utilisé.')
      const user: UserDef & { passwordHash: string | null } = { id: randomUUID(), email: input.email, displayName: input.displayName, roleSlug: input.roleSlug ?? 'viewer', accountStatus: 'ACTIVE', hasPassword: Boolean(input.passwordHash), passwordHash: input.passwordHash ?? null, createdAt: new Date().toISOString() }
      users.push(user)
      return pub(user)
    },
    findUserByEmail: async (email) => users.find((u) => u.email === email) ?? null,
    findUserById: async (id) => {
      const u = users.find((x) => x.id === id)
      return u ? pub(u) : null
    },
    listUsers: async () => users.map(pub),
    countUsers: async () => users.length,
    findRolePermissions: async (slug) => ROLE_PERMS[slug] ?? [],
    createSession: async (input: CreateSessionInput) => {
      const s: SessionDef = { id: randomUUID(), userId: input.userId, accessTokenHash: input.accessTokenHash, refreshTokenHash: input.refreshTokenHash, userAgent: input.userAgent ?? null, ip: input.ip ?? null, expiresAt: input.expiresAt.toISOString(), refreshExpiresAt: input.refreshExpiresAt.toISOString(), revokedAt: null }
      sessions.push(s)
      return s
    },
    findSessionByAccessHash: async (hash) => {
      const s = sessions.find((x) => x.accessTokenHash === hash)
      const user = s ? await store.findUserById(s.userId) : null
      return s && user ? { ...s, user } : null
    },
    findSessionByRefreshHash: async (hash) => {
      const s = sessions.find((x) => x.refreshTokenHash === hash)
      const user = s ? await store.findUserById(s.userId) : null
      return s && user ? { ...s, user } : null
    },
    rotateSession: async (input: RotateSessionInput) => {
      const s = sessions.find((x) => x.id === input.id)
      if (!s) throw new ApiError(404, 'SESSION_NOT_FOUND', 'Session introuvable.')
      s.accessTokenHash = input.accessTokenHash
      s.refreshTokenHash = input.refreshTokenHash
      s.expiresAt = input.expiresAt.toISOString()
      s.refreshExpiresAt = input.refreshExpiresAt.toISOString()
      return s
    },
    revokeSession: async (id) => {
      const s = sessions.find((x) => x.id === id)
      if (s) s.revokedAt = new Date().toISOString()
    },
    revokeUserSessions: async (userId) => {
      for (const s of sessions) if (s.userId === userId) s.revokedAt = new Date().toISOString()
    },
    createInvitation: async (input) => {
      const inv: InvitationDef & { tokenHash: string } = { id: randomUUID(), email: input.email, siteId: input.siteId, roleSlug: input.roleSlug, expiresAt: input.expiresAt.toISOString(), acceptedAt: null, tokenHash: input.tokenHash }
      invitations.push(inv)
      const { tokenHash, ...rest } = inv
      void tokenHash
      return rest
    },
    findInvitationByTokenHash: async (hash) => {
      const inv = invitations.find((i) => i.tokenHash === hash)
      if (!inv) return null
      const { tokenHash, ...rest } = inv
      void tokenHash
      return rest
    },
    markInvitationAccepted: async (id) => {
      const inv = invitations.find((i) => i.id === id)
      if (inv) inv.acceptedAt = new Date().toISOString()
    },
    upsertMember: async (input) => {
      const existing = members.find((m) => m.userId === input.userId && m.siteId === input.siteId)
      if (existing) {
        Object.assign(existing, { roleSlug: input.roleSlug, rowRules: input.rowRules, fieldRules: input.fieldRules })
        return existing
      }
      const m: MemberDef = { id: randomUUID(), ...input }
      members.push(m)
      return m
    },
    findMember: async (userId, siteId) => members.find((m) => m.userId === userId && m.siteId === siteId) ?? null,
    listMembersBySite: async (siteId) => members.filter((m) => m.siteId === siteId),
    deleteMember: async (id) => {
      const idx = members.findIndex((m) => m.id === id)
      if (idx < 0) throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Membre introuvable.')
      members.splice(idx, 1)
    },
  }
  return Object.assign(store, { users, sessions })
}
