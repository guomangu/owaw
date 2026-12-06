import type { MemberDef, UserStore } from './user-store.js'

export interface UpsertMemberInput {
  userId: string
  siteId: string
  roleSlug: string
  rowRules: Record<string, unknown>
  fieldRules: Record<string, unknown>
}

/** Port membres par site (règles ligne/champ du RBAC fin). */
export interface MemberStore {
  upsertMember: (input: UpsertMemberInput) => Promise<MemberDef>
  findMember: (userId: string, siteId: string) => Promise<MemberDef | null>
  listMembersBySite: (siteId: string) => Promise<MemberDef[]>
  deleteMember: (id: string) => Promise<void>
}

/** Store d'auth complet (utilisateurs + sessions + invitations + membres). */
export type AuthStore = UserStore & MemberStore
