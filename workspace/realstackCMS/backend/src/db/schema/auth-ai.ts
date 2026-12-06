import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { cmsSites } from './sites.js'

/** R\u00f4les RBAC (permissions en jokers `*` / `prefix:*`). */
export const cmsRoles = pgTable('cms_roles', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  permissions: jsonb('permissions').notNull().default([]),
  isSystem: boolean('is_system').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

/** Utilisateurs (PIN / magic link, soft-delete via account_status). */
export const cmsUsers = pgTable('cms_users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: text('email').notNull().unique(),
  displayName: text('display_name').notNull(),
  pinHash: text('pin_hash'),
  passwordHash: text('password_hash'),
  magicTokenHash: text('magic_token_hash'),
  magicExpiresAt: timestamp('magic_expires_at', { withTimezone: true }),
  roleSlug: text('role_slug').notNull().default('viewer').references(() => cmsRoles.slug),
  accountStatus: text('account_status').notNull().default('ACTIVE'),
  preferredLocale: text('preferred_locale').notNull().default('fr'),
  preferredTheme: text('preferred_theme').notNull().default('auto'),
  resetTokenHash: text('reset_token_hash'),
  resetExpiresAt: timestamp('reset_expires_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

/** Tokens API/IA scop\u00e9s (hash SHA-256 stock\u00e9, pr\u00e9fixe 12 chars en clair). */
export const cmsApiTokens = pgTable(
  'cms_api_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    tokenPrefix: text('token_prefix').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    actorKind: text('actor_kind').notNull().default('ai'),
    kind: text('kind').notNull().default('api'),
    description: text('description').notNull().default(''),
    scopes: jsonb('scopes').notNull().default([]),
    allowedSiteIds: jsonb('allowed_site_ids'),
    rateLimitRpm: integer('rate_limit_rpm').notNull().default(120),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('cms_api_tokens_kind_idx').on(table.actorKind)]
)

/** Snapshots de configuration (Config-as-Code + rollback). */
export const cmsConfigSnapshots = pgTable(
  'cms_config_snapshots',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id').notNull().references(() => cmsSites.id),
    label: text('label').notNull(),
    source: text('source').notNull().default('manual'),
    actorId: text('actor_id'),
    idempotencyKey: text('idempotency_key'),
    payload: jsonb('payload').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('cms_snapshots_idempotency_idx').on(table.idempotencyKey),
    index('cms_snapshots_site_recent_idx').on(table.siteId, table.createdAt),
  ]
)

/** Journal d'audit immuable. */
export const cmsAuditLogs = pgTable(
  'cms_audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id'),
    actorType: text('actor_type').notNull(),
    actorId: text('actor_id'),
    action: text('action').notNull(),
    resourceType: text('resource_type').notNull(),
    resourceId: text('resource_id').notNull(),
    diffSummary: jsonb('diff_summary').notNull().default({}),
    requestId: text('request_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('cms_audit_site_recent_idx').on(table.siteId, table.createdAt),
    index('cms_audit_resource_idx').on(table.resourceType, table.resourceId),
  ]
)
