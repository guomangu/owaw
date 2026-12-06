export interface RedirectDef {
  id: string
  siteId: string
  sourcePath: string
  targetPath: string
  statusCode: number
  isRegex: boolean
  hitCount: number
  createdAt: string
}

export interface RedirectInput {
  sourcePath: string
  targetPath: string
  statusCode: number
  isRegex?: boolean
}

export const REDIRECT_STATUSES = [301, 302, 307, 308, 410] as const

/** Port de persistance des redirections HTTP par site. */
export interface RedirectStore {
  create: (siteId: string, input: RedirectInput) => Promise<RedirectDef>
  update: (id: string, input: Partial<RedirectInput>) => Promise<RedirectDef>
  listBySite: (siteId: string) => Promise<RedirectDef[]>
  findBySource: (siteId: string, sourcePath: string) => Promise<RedirectDef | null>
  delete: (id: string) => Promise<void>
  incrementHits: (id: string) => Promise<void>
}
