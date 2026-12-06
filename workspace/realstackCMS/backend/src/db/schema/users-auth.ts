import { index, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { cmsRoles, cmsUsers } from './auth-ai.js'
import { cmsSites } from './sites.js'

/** Sessions utilisateur (tokens d'accès + refresh rotatifs, stockés hachés sha256). */
export const cmsSessions = pgTable(
  'cms_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => cmsUsers.id),
    accessTokenHash: text('access_token_hash').notNull().unique(),
    refreshTokenHash: text('refresh_token_hash').notNull().unique(),
    userAgent: text('user_agent'),
    ip: text('ip'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    refreshExpiresAt: timestamp('refresh_expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('cms_sessions_user_idx').on(table.userId, table.revokedAt)]
)

/** Invitations nominatives (token haché, expiration, acceptation unique). */
export const cmsInvitations = pgTable(
  'cms_invitations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull(),
    siteId: uuid('site_id').references(() => cmsSites.id),
    roleSlug: text('role_slug').notNull().default('editor').references(() => cmsRoles.slug),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('cms_invitations_email_idx').on(table.email)]
)

/** Membres d'un site avec règles ligne/champ (RBAC fin). */
export const cmsSiteMembers = pgTable(
  'cms_site_members',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => cmsUsers.id),
    siteId: uuid('site_id').notNull().references(() => cmsSites.id),
    roleSlug: text('role_slug').notNull().references(() => cmsRoles.slug),
    rowRules: jsonb('row_rules').notNull().default({}),
    fieldRules: jsonb('field_rules').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('cms_site_members_user_site_idx').on(table.userId, table.siteId)]
)
