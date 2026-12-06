import type { DocumentQuery, FilterNode, NearFilter } from '../documents/document.types.js'

export const DISPLAY_MODES = ['grid', 'list', 'map', 'table', 'kanban', 'carousel'] as const
export type DisplayMode = (typeof DISPLAY_MODES)[number]

export interface ExposedFilter {
  field: string
  label?: string
  type?: 'enum' | 'boolean' | 'string' | 'number' | 'date'
}

export interface ViewConfig {
  id: string
  siteId: string
  uid: string
  name: string
  entityUid: string
  queryConfig: DocumentQuery
  exposedFilters: ExposedFilter[]
  displayMode: DisplayMode
  cardTemplateUid: string
  layoutConfig: Record<string, unknown>
  cacheTtlSec: number
  filterLogic?: 'AND' | 'OR'
  contextualFilters?: unknown[]
  viewMode?: string
  paginationConfig?: Record<string, unknown>
}

export interface ViewInput {
  uid: string
  name: string
  entityUid: string
  queryConfig?: DocumentQuery
  exposedFilters?: ExposedFilter[]
  displayMode?: DisplayMode
  cardTemplateUid: string
  layoutConfig?: Record<string, unknown>
  cacheTtlSec?: number
  filterLogic?: 'AND' | 'OR'
  contextualFilters?: unknown[]
  viewMode?: string
  paginationConfig?: Record<string, unknown>
}

export interface ViewExecuteParams {
  filters?: FilterNode
  sort?: string | string[]
  limit?: number
  offset?: number
  cursor?: string
  near?: NearFilter
  routeEntity?: Record<string, unknown>
  currentDocId?: string
}
