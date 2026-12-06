/** Visual editing (D10) : protocole `data-rs-source` + messages postMessage entre preview et Studio. */

export const RS_SOURCE_ATTR = 'data-rs-source'
export const RS_EDIT_MESSAGE = 'rs:edit'
export const RS_PREVIEW_INIT_MESSAGE = 'rs:preview-init'

export interface RsSource {
  entityUid: string
  docId: string
  field: string
  locale: string
}

/** Format canonique du marqueur : `entityUid:docId:field:locale`. */
export function formatRsSource(src: RsSource): string {
  return `${src.entityUid}:${src.docId}:${src.field}:${src.locale}`
}

/** Parse un marqueur `data-rs-source` (null si invalide). */
export function parseRsSource(raw: string): RsSource | null {
  const parts = raw.split(':')
  if (parts.length !== 4 || !parts[0] || !parts[1] || !parts[3]) return null
  return { entityUid: parts[0], docId: parts[1], field: parts[2], locale: parts[3] }
}

/** URL Studio d'édition du champ pointé par le marqueur. */
export function studioEditPath(siteSlug: string, src: RsSource): string {
  const query = new URLSearchParams({ doc: src.docId, field: src.field, locale: src.locale })
  return `/studio/${siteSlug}/content/${src.entityUid}?${query.toString()}`
}
