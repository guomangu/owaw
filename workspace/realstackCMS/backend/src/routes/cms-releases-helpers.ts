import { z } from 'zod'
import type { Context } from 'hono'
import { ApiError } from '../lib/errors.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { ReleaseStore } from '../cms/releases/release-store.js'
import type { DocumentStore } from '../cms/documents/document-store.types.js'
import type { TagCache } from '../cms/cache/tag-cache.js'
import type { EventBus } from '../cms/events/event-bus.js'
import type { Authorizer } from '../cms/auth/authorizer.js'

export const ReleaseInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).nullable().optional(),
})

export const ItemInputSchema = z.object({
  docRowId: z.string().uuid(),
  entityUid: z.string().min(1).max(80),
}).or(z.object({ pageId: z.string().min(1).max(120) }))

export interface ReleasesDeps {
  sites: SiteStore
  releases: ReleaseStore
  docStore: DocumentStore
  tagCache?: TagCache
  events?: EventBus
  enqueue?: (queue: string, name: string, payload: unknown, opts?: { jobId?: string; delay?: number }) => Promise<unknown>
  tx?: <T>(fn: () => Promise<T>) => Promise<T>
  pageReleases?: {
    snapshot(siteId: string, pageId: string): Promise<unknown>
    addItem(releaseId: string, item: { pageId: string; snapshot: unknown }): Promise<unknown>
    publish(releaseId: string, publishDocuments: () => Promise<unknown>): Promise<unknown>
  }
  authorizer?: Authorizer
}

export function publishReleaseBundle(deps: ReleasesDeps, releaseId: string, publishDocuments: () => Promise<unknown>) {
  return deps.pageReleases ? deps.pageReleases.publish(releaseId, publishDocuments) : publishDocuments()
}

export async function siteOr404(deps: ReleasesDeps, c: Context) {
  const site = await deps.sites.findBySlug(c.req.param('siteSlug') as string)
  if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
  return site
}
