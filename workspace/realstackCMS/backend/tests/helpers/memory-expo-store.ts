import { randomUUID } from 'node:crypto'
import type { ExpoStore, ExpoAppInput, ExpoAppPatch, ExpoReleaseInput } from '../../src/cms/expo/expo-store.js'
import type { ExpoAppDef, ExpoReleaseDef } from '../../src/cms/expo/expo.types.js'
import { ApiError } from '../../src/lib/errors.js'

/** ExpoStore en mémoire pour les tests (aucune DB). */
export function createMemoryExpoStore(): ExpoStore & { apps: ExpoAppDef[]; releases: ExpoReleaseDef[] } {
  const apps: ExpoAppDef[] = []
  const releases: ExpoReleaseDef[] = []
  const toApp = (r: ExpoAppDef): ExpoAppDef => ({ ...r })
  const toRelease = (r: ExpoReleaseDef): ExpoReleaseDef => ({ ...r })
  return {
    apps,
    releases,
    listAppsBySite: async (siteId) => apps.filter((a) => a.siteId === siteId).map(toApp),
    findAppBySlug: async (siteId, slug) => apps.find((a) => a.siteId === siteId && a.slug === slug) ?? null,
    findAppById: async (id) => apps.find((a) => a.id === id) ?? null,
    createApp: async (siteId, input: ExpoAppInput) => {
      if (apps.some((a) => a.siteId === siteId && a.slug === input.slug)) {
        throw new ApiError(409, 'EXPO_APP_CONFLICT', 'Slug déjà utilisé sur ce site.')
      }
      const row: ExpoAppDef = {
        id: randomUUID(),
        siteId,
        slug: input.slug,
        name: input.name,
        iosBundleId: input.iosBundleId ?? null,
        androidPackage: input.androidPackage ?? null,
        runtimeVersion: input.runtimeVersion,
        branding: { ...input.branding },
        navigation: [...input.navigation],
        featureFlags: { ...input.featureFlags },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      apps.push(row)
      return toApp(row)
    },
    updateApp: async (id, patch: ExpoAppPatch) => {
      const row = apps.find((a) => a.id === id)
      if (!row) throw new ApiError(404, 'EXPO_APP_NOT_FOUND', 'App introuvable.')
      Object.assign(row, patch, { updatedAt: new Date().toISOString() })
      return toApp(row)
    },
    deleteApp: async (id) => {
      const idx = apps.findIndex((a) => a.id === id)
      if (idx < 0) throw new ApiError(404, 'EXPO_APP_NOT_FOUND', 'App introuvable.')
      apps.splice(idx, 1)
    },
    createRelease: async (appId, input: ExpoReleaseInput) => {
      const row: ExpoReleaseDef = {
        id: randomUUID(),
        appId,
        channel: input.channel,
        runtimeVersion: input.runtimeVersion,
        platform: input.platform,
        bundleAssetId: input.bundleAssetId ?? null,
        assetsManifest: [...input.assetsManifest],
        commitSha: input.commitSha ?? null,
        notes: input.notes ?? null,
        isActive: true,
        createdAt: new Date().toISOString(),
      }
      releases.push(row)
      return toRelease(row)
    },
    listReleases: async (appId, limit = 50) =>
      releases.filter((r) => r.appId === appId).slice(-Math.min(limit, 200)).reverse().map(toRelease),
    findReleaseById: async (id) => releases.find((r) => r.id === id) ?? null,
    findActiveRelease: async (appId, opts) => {
      const active = releases.filter((r) => r.appId === appId && r.isActive)
      return (
        active.find(
          (r) =>
            (r.platform === 'all' || !opts.platform || r.platform === opts.platform) &&
            (!opts.channel || r.channel === opts.channel) &&
            (!opts.runtimeVersion || r.runtimeVersion === opts.runtimeVersion)
        ) ?? null
      )
    },
    setActiveRelease: async (appId, releaseId) => {
      for (const r of releases) if (r.appId === appId && r.id !== releaseId) r.isActive = false
      const row = releases.find((r) => r.id === releaseId)
      if (!row) throw new ApiError(404, 'EXPO_RELEASE_NOT_FOUND', 'Release introuvable.')
      row.isActive = true
      return toRelease(row)
    },
  }
}
