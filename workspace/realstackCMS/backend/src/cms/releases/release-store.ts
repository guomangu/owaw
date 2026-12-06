export interface ReleaseDef {
  id: string
  siteId: string
  name: string
  description: string | null
  status: 'draft' | 'scheduled' | 'published' | 'rolled_back'
  scheduledAt: string | null
  publishedAt: string | null
  rolledBackAt: string | null
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

export interface ReleaseItem {
  id: string
  releaseId: string
  docRowId: string
  entityUid: string
  snapshot: Record<string, unknown>
  previousSnapshot: Record<string, unknown> | null
  createdAt: string
}

export interface ReleaseInput {
  name: string
  description?: string | null
  createdBy?: string | null
}

export interface ReleaseItemInput {
  docRowId: string
  entityUid: string
  snapshot: Record<string, unknown>
}

/** Port de persistance des releases (cms_releases / cms_release_items). */
export interface ReleaseStore {
  create: (siteId: string, input: ReleaseInput) => Promise<ReleaseDef>
  listBySite: (siteId: string) => Promise<ReleaseDef[]>
  get: (id: string) => Promise<ReleaseDef | null>
  setStatus: (id: string, status: ReleaseDef['status'], patch?: { scheduledAt?: string | null; publishedAt?: string | null; rolledBackAt?: string | null }) => Promise<void>
  delete: (id: string) => Promise<void>
  addItem: (releaseId: string, input: ReleaseItemInput) => Promise<ReleaseItem>
  listItems: (releaseId: string) => Promise<ReleaseItem[]>
  removeItem: (id: string) => Promise<void>
  setItemPrevious: (itemId: string, snapshot: Record<string, unknown>) => Promise<void>
}
