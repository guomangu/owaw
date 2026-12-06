import { cmsExpoApps, cmsExpoReleases } from '../../db/schema.js'
import type { ExpoAppDef, ExpoReleaseDef } from './expo.types.js'

export function appToDef(row: typeof cmsExpoApps.$inferSelect): ExpoAppDef {
  return {
    id: String(row.id),
    siteId: String(row.siteId),
    slug: row.slug,
    name: row.name,
    iosBundleId: row.iosBundleId,
    androidPackage: row.androidPackage,
    runtimeVersion: row.runtimeVersion,
    branding: (row.brandingJson ?? {}) as Record<string, unknown>,
    navigation: Array.isArray(row.navigationJson) ? row.navigationJson : [],
    featureFlags: (row.featureFlagsJson ?? {}) as Record<string, unknown>,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
  }
}

export function releaseToDef(row: typeof cmsExpoReleases.$inferSelect): ExpoReleaseDef {
  return {
    id: String(row.id),
    appId: String(row.appId),
    channel: row.channel as ExpoReleaseDef['channel'],
    runtimeVersion: row.runtimeVersion,
    platform: row.platform as ExpoReleaseDef['platform'],
    bundleAssetId: row.bundleAssetId ? String(row.bundleAssetId) : null,
    assetsManifest: Array.isArray(row.assetsManifestJson) ? row.assetsManifestJson : [],
    commitSha: row.commitSha,
    notes: row.notes,
    isActive: row.isActive,
    createdAt: new Date(row.createdAt).toISOString(),
  }
}

