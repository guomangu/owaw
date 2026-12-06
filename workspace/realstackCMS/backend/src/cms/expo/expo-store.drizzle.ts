import { and, desc, eq, ne } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsExpoApps, cmsExpoReleases } from '../../db/schema.js'
import { appToDef, releaseToDef } from './expo-mappers.js'
import { ApiError } from '../../lib/errors.js'
import type { ExpoStore, ExpoAppInput, ExpoAppPatch, ExpoReleaseInput } from './expo-store.js'
import type { ExpoAppDef, ExpoReleaseDef } from './expo.types.js'

/** Implémentation Drizzle/Postgres du ExpoStore (rollback = transaction : une seule release active). */
export function createDrizzleExpoStore(): ExpoStore {
  const db = () => getDb()
  return {
    listAppsBySite: async (siteId) => (await db().select().from(cmsExpoApps).where(eq(cmsExpoApps.siteId, siteId))).map(appToDef),
    findAppBySlug: async (siteId, slug) => {
      const [row] = await db().select().from(cmsExpoApps).where(and(eq(cmsExpoApps.siteId, siteId), eq(cmsExpoApps.slug, slug))).limit(1)
      return row ? appToDef(row) : null
    },
    findAppById: async (id) => {
      const [row] = await db().select().from(cmsExpoApps).where(eq(cmsExpoApps.id, id)).limit(1)
      return row ? appToDef(row) : null
    },
    createApp: async (siteId, input: ExpoAppInput) => {
      try {
        const [row] = await db()
          .insert(cmsExpoApps)
          .values({ siteId, slug: input.slug, name: input.name, iosBundleId: input.iosBundleId ?? null, androidPackage: input.androidPackage ?? null, runtimeVersion: input.runtimeVersion, brandingJson: input.branding, navigationJson: input.navigation, featureFlagsJson: input.featureFlags })
          .returning()
        return appToDef(row)
      } catch (error) {
        throw new ApiError(409, 'EXPO_APP_CONFLICT', `Une app avec ce slug existe déjà sur ce site.`, error)
      }
    },
    updateApp: async (id, patch: ExpoAppPatch) => {
      const [row] = await db()
        .update(cmsExpoApps)
        .set({ ...patch, brandingJson: patch.branding, navigationJson: patch.navigation, featureFlagsJson: patch.featureFlags, updatedAt: new Date() })
        .where(eq(cmsExpoApps.id, id))
        .returning()
      if (!row) throw new ApiError(404, 'EXPO_APP_NOT_FOUND', 'App introuvable.')
      return appToDef(row)
    },
    deleteApp: async (id) => {
      const [row] = await db().delete(cmsExpoApps).where(eq(cmsExpoApps.id, id)).returning()
      if (!row) throw new ApiError(404, 'EXPO_APP_NOT_FOUND', 'App introuvable.')
    },
    createRelease: async (appId, input: ExpoReleaseInput) => {
      const [row] = await db()
        .insert(cmsExpoReleases)
        .values({ appId, channel: input.channel, runtimeVersion: input.runtimeVersion, platform: input.platform, bundleAssetId: input.bundleAssetId ?? null, assetsManifestJson: input.assetsManifest, commitSha: input.commitSha ?? null, notes: input.notes ?? null })
        .returning()
      return releaseToDef(row)
    },
    listReleases: async (appId, limit = 50) => {
      const rows = await db().select().from(cmsExpoReleases).where(eq(cmsExpoReleases.appId, appId)).orderBy(desc(cmsExpoReleases.createdAt)).limit(Math.min(limit, 200))
      return rows.map(releaseToDef)
    },
    findReleaseById: async (id) => {
      const [row] = await db().select().from(cmsExpoReleases).where(eq(cmsExpoReleases.id, id)).limit(1)
      return row ? releaseToDef(row) : null
    },
    findActiveRelease: async (appId, opts) => {
      const rows = await db()
        .select()
        .from(cmsExpoReleases)
        .where(and(eq(cmsExpoReleases.appId, appId), eq(cmsExpoReleases.isActive, true)))
        .orderBy(desc(cmsExpoReleases.createdAt))
        .limit(10)
      const matching = rows
        .map(releaseToDef)
        .filter(
          (r) =>
            (r.platform === 'all' || !opts.platform || r.platform === opts.platform) &&
            (!opts.channel || r.channel === opts.channel) &&
            (!opts.runtimeVersion || r.runtimeVersion === opts.runtimeVersion)
        )
      return matching[0] ?? null
    },
    setActiveRelease: async (appId, releaseId) => {
      return db().transaction(async (tx) => {
        await tx.update(cmsExpoReleases).set({ isActive: false }).where(and(eq(cmsExpoReleases.appId, appId), ne(cmsExpoReleases.id, releaseId)))
        const [row] = await tx.update(cmsExpoReleases).set({ isActive: true }).where(eq(cmsExpoReleases.id, releaseId)).returning()
        if (!row) throw new ApiError(404, 'EXPO_RELEASE_NOT_FOUND', 'Release introuvable.')
        return releaseToDef(row)
      })
    },
  }
}

