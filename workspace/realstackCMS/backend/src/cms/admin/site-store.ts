import type { SiteDef } from '../registry/registry.types.js'
export interface SiteInput {
  slug: string
  name: string
  domain?: string | null
  defaultLocale?: string
  locales?: string[]
  localeFallback?: Record<string, string>
  themeTokens?: Record<string, unknown>
  siteVariables?: Record<string, unknown>
  navigation?: unknown[]
  seoDefaults?: Record<string, unknown>
  preferences?: Record<string, unknown>
  status?: 'draft' | 'published' | 'archived'
}

export type SitePatch = Partial<Omit<SiteInput, 'slug'>> & { slug?: string }

/** Port d'acc\u00e8s aux sites (impl\u00e9mentation Drizzle injectable pour les tests). */
export interface SiteStore {
  listActive: () => Promise<SiteDef[]>
  findBySlug: (slug: string) => Promise<SiteDef | null>
  findById: (id: string) => Promise<SiteDef | null>
  create: (input: SiteInput) => Promise<SiteDef>
  update: (id: string, patch: SitePatch) => Promise<SiteDef>
  softDelete: (id: string) => Promise<void>
}
