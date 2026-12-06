
export interface PageBlock {
  type: 'hero' | 'view' | 'entity_detail' | 'richtext'
  viewUid?: string
  title?: string
  text?: string
  entityUid?: string
}

export interface Page {
  id: string
  siteId: string
  slug: string
  path: string
  title: string
  pageKind: 'static' | 'collection' | 'entity_detail'
  boundEntityUid: string | null
  blocks: PageBlock[]
  tree?: import('../canvas/canvas.types.js').CanvasNode[]
  seo: Record<string, unknown>
  status: 'draft' | 'published'
  locale: string
  version: number
}

export interface PageInput {
  slug: string
  path: string
  title: string
  pageKind?: Page['pageKind']
  boundEntityUid?: string | null
  blocks?: PageBlock[]
  tree?: import('../canvas/canvas.types.js').CanvasNode[]
  seo?: Record<string, unknown>
  status?: 'draft' | 'published'
  locale?: string
}

export interface PageStore {
  listBySite: (siteId: string) => Promise<Page[]>
  findPublishedByPath: (siteId: string, path: string, locale: string) => Promise<Page | null>
  findById: (id: string) => Promise<Page | null>
  upsert: (siteId: string, id: string | null, input: PageInput) => Promise<Page>
  softDelete: (siteId: string, id: string) => Promise<void>
}

export interface AliasRow {
  sourcePath: string
  targetPath: string
  httpCode: number
  entityDocId: string | null
}

export interface AliasStore {
  findBySource: (siteId: string, sourcePath: string) => Promise<AliasRow | null>
  create: (input: { siteId: string; sourcePath: string; targetPath: string; httpCode?: number; entityDocId?: string }) => Promise<void>
  listBySite: (siteId: string) => Promise<AliasRow[]>
}
