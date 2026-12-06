import type { FieldDef } from '../registry/registry.types.js'
import type { DocumentStore } from './document-store.types.js'
import type { PopulateInput, PopulateSpec } from './document.types.js'

export const MAX_POPULATE_DEPTH = 4

export interface PopulateNode {
  field: string
  spec: PopulateSpec
  children: PopulateNode[]
}

export interface PopulateContext {
  store: Pick<DocumentStore, 'relationsForSources' | 'docsByIds'>
  fieldByName: Map<string, FieldDef>
  resolveRelationTarget: (entityUid: string, field: string) => PopulateContext | null
}

/** Normalise PopulateInput (tableau ou objet) en arbre de n\u0153uds. */
export function normalizePopulate(input?: PopulateInput): PopulateNode[] {
  if (!input) return []
  if (Array.isArray(input)) return input.map((field) => ({ field, spec: {}, children: [] }))
  return Object.entries(input).map(([field, spec]) => ({
    field,
    spec: spec === true ? {} : spec,
    children: normalizePopulate(spec === true ? undefined : spec.populate),
  }))
}

