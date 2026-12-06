import { z } from 'zod'

export interface ExpoAppDef {
  id: string
  siteId: string
  slug: string
  name: string
  iosBundleId: string | null
  androidPackage: string | null
  runtimeVersion: string
  branding: Record<string, unknown>
  navigation: unknown[]
  featureFlags: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export interface ExpoReleaseDef {
  id: string
  appId: string
  channel: 'dev' | 'staging' | 'production'
  runtimeVersion: string
  platform: 'ios' | 'android' | 'all'
  bundleAssetId: string | null
  assetsManifest: unknown[]
  commitSha: string | null
  notes: string | null
  isActive: boolean
  createdAt: string
}

export const ExpoAppInputSchema = z.object({
  slug: z.string().trim().regex(/^[a-z0-9][a-z0-9-]{0,63}$/),
  name: z.string().trim().min(1).max(120),
  iosBundleId: z.string().trim().max(255).nullable().optional(),
  androidPackage: z.string().trim().max(255).nullable().optional(),
  runtimeVersion: z.string().trim().max(32).default('1.0.0'),
  branding: z.record(z.string(), z.unknown()).default({}),
  navigation: z.array(z.unknown()).default([]),
  featureFlags: z.record(z.string(), z.unknown()).default({}),
})

export const ExpoAppPatchSchema = ExpoAppInputSchema.partial()

export const ExpoReleaseInputSchema = z.object({
  channel: z.enum(['dev', 'staging', 'production']).default('production'),
  runtimeVersion: z.string().trim().max(32),
  platform: z.enum(['ios', 'android', 'all']).default('all'),
  bundleAssetId: z.string().uuid().nullable().optional(),
  assetsManifest: z.array(z.unknown()).default([]),
  commitSha: z.string().trim().max(64).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
})
