/** Visual editing (D10) — miroir du protocole frontend `data-rs-source` + postMessage. */

export const RS_SOURCE_ATTR = 'data-rs-source'
export const RS_EDIT_MESSAGE = 'rs:edit'
export const RS_PREVIEW_INIT_MESSAGE = 'rs:preview-init'

export interface RsSource {
  entityUid: string
  docId: string
  field: string
  locale: string
}

export function formatRsSource(src: RsSource): string {
  return `${src.entityUid}:${src.docId}:${src.field}:${src.locale}`
}

export function parseRsSource(raw: string): RsSource | null {
  const parts = raw.split(':')
  if (parts.length !== 4 || !parts[0] || !parts[1] || !parts[3]) return null
  return { entityUid: parts[0], docId: parts[1], field: parts[2], locale: parts[3] }
}
