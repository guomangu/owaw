import { ApiError } from '../../lib/errors.js'
import type { DocumentPage, DocumentQuery, FilterNode } from '../documents/document.types.js'
import type { DocumentServiceApi } from '../documents/document-service.js'
import type { ViewConfig, ViewExecuteParams } from './view.types.js'

function pickExposedFilters(view: ViewConfig, filters: FilterNode | undefined): FilterNode | undefined {
  if (!filters) return undefined
  const allowed = new Set(view.exposedFilters.map((f) => f.field))
  const out: FilterNode = {}
  for (const [key, value] of Object.entries(filters)) {
    if (key.startsWith('$')) {
      if (key === '$and' || key === '$or') {
        if (!Array.isArray(value)) throw new ApiError(400, 'INVALID_QUERY_FIELD', `${key} exige un tableau.`)
        out[key] = value.map((v) => pickExposedFilters(view, v as FilterNode) ?? {})
        continue
      }
      throw new ApiError(400, 'INVALID_QUERY_FIELD', `Op\u00e9rateur "${key}" non expos\u00e9 par la vue.`)
    }
    if (!allowed.has(key)) {
      throw new ApiError(400, 'INVALID_QUERY_FIELD', `Filtre "${key}" non expos\u00e9 par la vue "${view.uid}".`)
    }
    out[key] = value
  }
  return out
}

/** Fusionne query_config de la vue + filtres expos\u00e9s du visiteur, puis ex\u00e9cute findMany. */
export async function executeView(
  view: ViewConfig,
  params: ViewExecuteParams,
  api: DocumentServiceApi
): Promise<DocumentPage> {
  const saved = view.queryConfig.filters ?? {}, visitor = pickExposedFilters(view, params.filters) ?? {}
  const contextual: FilterNode = {}
  for (const raw of view.contextualFilters ?? []) {
    if (!raw || typeof raw !== 'object') continue
    const f = raw as Record<string, unknown>, field = String(f.field ?? '')
    if (f.excludeCurrentDocId === true && params.currentDocId) contextual.documentId = { $ne: params.currentDocId }
    if (f.matchRouteField && field) { const path = String(f.matchRouteField).split('.').reduce((v: unknown, k) => v && typeof v === 'object' ? (v as Record<string, unknown>)[k] : undefined, params.routeEntity); if (path !== undefined) contextual[field] = path }
    if ((f.taxonomyField ?? f.tagField) && (f.taxonomyValue ?? f.tagValue) !== undefined) contextual[String(f.taxonomyField ?? f.tagField)] = f.taxonomyValue ?? f.tagValue
  }
  const filters = view.filterLogic === 'OR' && Object.keys(saved).length && Object.keys(visitor).length ? { ...contextual, $or: [saved, visitor] } : Object.keys(saved).length && Object.keys(visitor).length ? { ...contextual, $and: [saved, visitor] } : { ...saved, ...visitor, ...contextual }
  const query: DocumentQuery = {
    ...view.queryConfig,
    sort: params.sort ?? view.queryConfig.sort,
    limit: params.limit ?? view.queryConfig.limit,
    offset: params.offset ?? view.queryConfig.offset,
    cursor: params.cursor ?? view.queryConfig.cursor,
    near: params.near ?? view.queryConfig.near,
    filters,
  }
  return api.findMany(query)
}
