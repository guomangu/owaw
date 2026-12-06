export interface UserDef {
  id: string
  email: string
  displayName: string
  roleSlug: string
  accountStatus: string
  hasPassword: boolean
  createdAt: string
}

export interface SessionDef {
  id: string
  userId: string
  accessTokenHash: string
  refreshTokenHash: string
  userAgent: string | null
  ip: string | null
  expiresAt: string
  refreshExpiresAt: string
  revokedAt: string | null
}

export interface InvitationDef {
  id: string
  email: string
  siteId: string | null
  roleSlug: string
  expiresAt: string
  acceptedAt: string | null
}

export interface MemberDef {
  id: string
  userId: string
  siteId: string
  roleSlug: string
  rowRules: Record<string, unknown>
  fieldRules: Record<string, unknown>
}

export interface CreateUserInput {
  email: string
  displayName: string
  passwordHash?: string | null
  roleSlug?: string
}

export interface CreateSessionInput {
  userId: string
  accessTokenHash: string
  refreshTokenHash: string
  expiresAt: Date
  refreshExpiresAt: Date
  userAgent?: string
  ip?: string
}

export interface RotateSessionInput {
  id: string
  accessTokenHash: string
  refreshTokenHash: string
  expiresAt: Date
  refreshExpiresAt: Date
}

/** Port d'accès aux utilisateurs, sessions, invitations et membres (RBAC par site). */
export interface UserStore {
  createUser: (input: CreateUserInput) => Promise<UserDef>
  findUserByEmail: (email: string) => Promise<(UserDef & { passwordHash: string | null }) | null>
  findUserById: (id: string) => Promise<UserDef | null>
  listUsers: () => Promise<UserDef[]>
  countUsers: () => Promise<number>
  findRolePermissions: (roleSlug: string) => Promise<string[]>
  createSession: (input: CreateSessionInput) => Promise<SessionDef>
  findSessionByAccessHash: (hash: string) => Promise<(SessionDef & { user: UserDef }) | null>
  findSessionByRefreshHash: (hash: string) => Promise<(SessionDef & { user: UserDef }) | null>
  rotateSession: (input: RotateSessionInput) => Promise<SessionDef>
  revokeSession: (id: string) => Promise<void>
  revokeUserSessions: (userId: string) => Promise<void>
  createInvitation: (input: { email: string; siteId: string | null; roleSlug: string; tokenHash: string; expiresAt: Date }) => Promise<InvitationDef>
  findInvitationByTokenHash: (hash: string) => Promise<InvitationDef | null>
  markInvitationAccepted: (id: string) => Promise<void>
}
