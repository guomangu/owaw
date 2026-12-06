import { ApiError } from '../../lib/errors.js'

/** Règles champ : liste blanche `allow` ou noire `deny` de noms de champs. */
export interface FieldRules {
  allow?: string[]
  deny?: string[]
}

/** Règles ligne : `ownOnly` (seulement ses propres documents) + statuts autorisés. */
export interface RowRules {
  ownOnly?: boolean
  allowedStatuses?: string[]
}

/** Masque les champs interdits sur un document (lecture). */
export function applyFieldRules<T extends { data: Record<string, unknown> }>(doc: T, rules: FieldRules | undefined): T {
  if (!rules || (!rules.allow && !rules.deny)) return doc
  const data = { ...doc.data }
  if (rules.deny) for (const f of rules.deny) delete data[f]
  if (rules.allow) {
    for (const key of Object.keys(data)) if (!rules.allow.includes(key)) delete data[key]
  }
  return { ...doc, data }
}

/** Rejette l'écriture si un champ du patch est interdit (écriture). */
export function assertFieldsWritable(fieldNames: string[], rules: FieldRules | undefined): void {
  if (!rules) return
  const forbidden = fieldNames.filter((f) => (rules.deny ?? []).includes(f) || (rules.allow ? !rules.allow.includes(f) : false))
  if (forbidden.length > 0) {
    throw new ApiError(403, 'FIELD_FORBIDDEN', `Champs non modifiables pour ce rôle : ${forbidden.join(', ')}.`)
  }
}

/** Prédicat ligne : autorise la lecture d'une ligne selon les règles et l'acteur. */
export function rowAllowed(row: { authorId?: string | null; status: string }, rules: RowRules | undefined, actorId: string): boolean {
  if (!rules) return true
  if (rules.ownOnly && row.authorId && row.authorId !== actorId) return false
  if (rules.allowedStatuses && rules.allowedStatuses.length > 0 && !rules.allowedStatuses.includes(row.status)) return false
  return true
}
