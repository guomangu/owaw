import type { EntityTypeDef } from '../registry/registry.types.js'

/** Slugifie un texte (minuscules, tirets, sans accents). */
export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
}

/** Extrait le texte de recherche plein texte des champs `searchable`. */
/** Extrait récursivement les chaînes d'une valeur (blocs/component imbriqués inclus). */
function collectText(value: unknown, out: string[]): void {
  if (typeof value === 'string') out.push(value)
  else if (typeof value === 'number' || typeof value === 'boolean') out.push(String(value))
  else if (Array.isArray(value)) for (const v of value) collectText(v, out)
  else if (value && typeof value === 'object') for (const v of Object.values(value)) collectText(v, out)
}

export function buildSearchText(entity: EntityTypeDef, data: Record<string, unknown>): string {
  const parts: string[] = []
  for (const field of entity.fields) {
    if (!field.searchable) continue
    collectText(data[field.name], parts)
  }
  return parts.join(' ').slice(0, 4_000)
}

/** Extrait la coordonnée géo d'un champ geo_point (WGS 84). */
export function extractGeo(entity: EntityTypeDef, data: Record<string, unknown>): { latitude: number | null; longitude: number | null } {
  const geoField = entity.fields.find((f) => f.fieldType === 'geo_point')
  const value = geoField ? data[geoField.name] : undefined
  if (value && typeof value === 'object' && 'lat' in value && 'lng' in value) {
    const { lat, lng } = value as { lat: number; lng: number }
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { latitude: lat, longitude: lng }
  }
  return { latitude: null, longitude: null }
}

/** G\u00e9n\u00e8re le slug automatique depuis le champ `slugField` (ou titre/nom/name). */
export function autoSlug(entity: EntityTypeDef, data: Record<string, unknown>): string | null {
  const source = entity.slugField ?? ['titre', 'title', 'nom', 'name', 'label'].find((f) => f in data) ?? null
  if (!source) return null
  const value = data[source]
  return typeof value === 'string' && value.trim() ? slugify(value) : null
}
