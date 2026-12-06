import { boolean, index, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { cmsSites } from './sites.js'

/** Apps Expo pilotées par le CMS (une par site, branding/navigation/feature flags en JSON). */
export const cmsExpoApps = pgTable(
  'cms_expo_apps',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id').notNull().references(() => cmsSites.id),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    iosBundleId: text('ios_bundle_id'),
    androidPackage: text('android_package'),
    runtimeVersion: text('runtime_version').notNull().default('1.0.0'),
    brandingJson: jsonb('branding_json').notNull().default({}),
    navigationJson: jsonb('navigation_json').notNull().default([]),
    featureFlagsJson: jsonb('feature_flags_json').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('cms_expo_apps_site_slug_idx').on(table.siteId, table.slug)]
)

/** Releases OTA servies selon le protocole Expo Updates (une active par app). */
export const cmsExpoReleases = pgTable(
  'cms_expo_releases',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    appId: uuid('app_id').notNull().references(() => cmsExpoApps.id),
    channel: text('channel').notNull().default('production'),
    runtimeVersion: text('runtime_version').notNull(),
    platform: text('platform').notNull().default('all'),
    bundleAssetId: uuid('bundle_asset_id'),
    assetsManifestJson: jsonb('assets_manifest_json').notNull().default([]),
    commitSha: text('commit_sha'),
    notes: text('notes'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('cms_expo_releases_app_idx').on(table.appId, table.isActive, table.createdAt)]
)
