import type { ActorContext } from '../auth/authorizer.js'
export type { ActorContext }
/** Op\u00e9rateurs de filtres support\u00e9s (matrice section 5.2 de la spec). */
export const FILTER_OPERATORS = [
  '$eq', '$ne', '$gt', '$gte', '$lt', '$lte', '$in', '$notIn',
  '$contains', '$containsi', '$startsWith', '$endsWith',
  '$between', '$notContains', '$notContainsi', '$startsWithi', '$endsWithi',
  '$null', '$notNull', '$and', '$or', '$not', '$search', '$near',
] as const
export type FilterOperator = (typeof FILTER_OPERATORS)[number]
/** N\u0153ud de filtre brut (style Strapi) : scalaires, op\u00e9rateurs ou relations imbriqu\u00e9es. */
export type FilterNode = { [key: string]: unknown }
export interface PopulateSpec {
  fields?: string[]
  filters?: FilterNode
  sort?: string | string[]
  limit?: number
  populate?: PopulateInput
}
export type PopulateInput = string[] | Record<string, true | PopulateSpec>
export type DocumentStatus = 'draft' | 'review' | 'in_review' | 'approved' | 'scheduled' | 'published' | 'archived'
export interface NearFilter {
  lat: number
  lng: number
  radiusKm: number
}
/** Requ\u00eate Strapi-like compl\u00e8te. */
export interface DocumentQuery {
  filters?: FilterNode
  sort?: string | string[]
  limit?: number
  offset?: number
  cursor?: string
  fields?: string[]
  populate?: PopulateInput
  status?: DocumentStatus | 'all'
  locale?: string
  q?: string
  near?: NearFilter
  releaseId?: string // preview de release (D11)
}
export interface DocumentEnvelope {
  id: string
  documentId: string
  entityUid: string
  slug: string | null
  locale: string
  status: string
  data: Record<string, unknown>
  relations: Record<string, DocumentEnvelope | DocumentEnvelope[]>
  computed: Record<string, unknown>
  version: number
  publishedAt: string | null
  firstPublishedAt?: string | null
  createdAt: string
  updatedAt: string
}
export interface DocumentPage {
  items: DocumentEnvelope[]
  total: number
  limit: number
  offset: number
}
export interface CreateDocumentInput {
  data: Record<string, unknown>
  relations?: Record<string, RelationInput>
  slug?: string | null
  locale?: string
  status?: DocumentStatus
}
export interface UpdateDocumentInput {
  data?: Record<string, unknown>
  relations?: Record<string, RelationInput>
  status?: DocumentStatus
  slug?: string | null
}

export type RelationInput = string | string[] | null | { connect?: string[]; disconnect?: string[]; set?: string[] }
export interface DocumentRevision {
  id: string
  docRowId: string
  version: number
  status: string
  data: Record<string, unknown>
  relationsSnapshot: Record<string, unknown>
  actorType: string
  actorId: string | null
  changeSummary: string | null
  createdAt: string
}
