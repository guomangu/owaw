import type { ExpoAppDef, ExpoReleaseDef } from './expo.types.js'

export interface ExpoAppInput {
  slug: string
  name: string
  iosBundleId?: string | null
  androidPackage?: string | null
  runtimeVersion: string
  branding: Record<string, unknown>
  navigation: unknown[]
  featureFlags: Record<string, unknown>
}

export type ExpoAppPatch = Partial<ExpoAppInput>

export interface ExpoReleaseInput {
  channel: 'dev' | 'staging' | 'production'
  runtimeVersion: string
  platform: 'ios' | 'android' | 'all'
  bundleAssetId?: string | null
  assetsManifest: unknown[]
  commitSha?: string | null
  notes?: string | null
}

/** Port d'accès au hub Expo (apps + releases OTA). */
export interface ExpoStore {
  listAppsBySite: (siteId: string) => Promise<ExpoAppDef[]>
  findAppBySlug: (siteId: string, slug: string) => Promise<ExpoAppDef | null>
  findAppById: (id: string) => Promise<ExpoAppDef | null>
  createApp: (siteId: string, input: ExpoAppInput) => Promise<ExpoAppDef>
  updateApp: (id: string, patch: ExpoAppPatch) => Promise<ExpoAppDef>
  deleteApp: (id: string) => Promise<void>
  createRelease: (appId: string, input: ExpoReleaseInput) => Promise<ExpoReleaseDef>
  listReleases: (appId: string, limit?: number) => Promise<ExpoReleaseDef[]>
  findReleaseById: (id: string) => Promise<ExpoReleaseDef | null>
  findActiveRelease: (appId: string, opts: { platform?: string; channel?: string; runtimeVersion?: string }) => Promise<ExpoReleaseDef | null>
  setActiveRelease: (appId: string, releaseId: string) => Promise<ExpoReleaseDef>
}
