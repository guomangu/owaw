import { boolean, index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { cmsSites } from './sites.js'

/** Domaines personnalisés d'un site (vérification DNS TXT + TLS on-demand via Caddy). */
export const cmsSiteDomains = pgTable(
  'cms_site_domains',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id').notNull().references(() => cmsSites.id, { onDelete: 'cascade' }),
    hostname: text('hostname').notNull(),
    role: text('role').notNull().default('alias'),
    redirectToPrimary: boolean('redirect_to_primary').notNull().default(false),
    verificationToken: text('verification_token').notNull(),
    dnsStatus: text('dns_status').notNull().default('pending'),
    tlsStatus: text('tls_status').notNull().default('pending'),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    lastCheckedAt: timestamp('last_checked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('cms_site_domains_hostname_idx').on(table.hostname),
    index('cms_site_domains_site_idx').on(table.siteId, table.role),
  ]
)
