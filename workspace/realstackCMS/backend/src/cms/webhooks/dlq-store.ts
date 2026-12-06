export interface DlqEntry {
  id: string
  siteId: string | null
  kind: 'webhook' | 'job'
  refId: string
  eventType: string | null
  payload: Record<string, unknown>
  attempts: number
  lastError: string | null
  status: 'failed' | 'replayed'
  failedAt: string
  replayedAt: string | null
}

export interface DlqInput {
  siteId?: string | null
  kind: 'webhook' | 'job'
  refId: string
  eventType?: string | null
  payload: Record<string, unknown>
  attempts: number
  lastError?: string | null
}

/** Port DLQ : entrées en échec définitif, listing par site, rejeu, purge. */
export interface DlqStore {
  record: (input: DlqInput) => Promise<DlqEntry>
  listBySite: (siteId: string, status?: 'failed' | 'replayed') => Promise<DlqEntry[]>
  get: (id: string) => Promise<DlqEntry | null>
  markReplayed: (id: string) => Promise<void>
  remove: (id: string) => Promise<void>
}
