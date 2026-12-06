import { randomUUID } from 'node:crypto'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'

/** Dossier racine des m\u00e9dias (CMS_MEDIA_DIR, mont\u00e9 :z en conteneur). */
export function mediaDir(): string {
  return path.resolve(process.env.CMS_MEDIA_DIR || 'data/media')
}

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
  'application/pdf': '.pdf',
}

/** Cl\u00e9 de stockage al\u00e9atoire (uuid + extension whitelist\u00e9e, jamais le nom d'origine). */
export function storageKeyFor(mime: string, filename: string): string {
  const known = EXT_BY_MIME[mime]
  const ext = known ?? path.extname(filename).slice(0, 8).toLowerCase().replace(/[^a-z0-9.]/g, '')
  return `${randomUUID()}${ext}`
}

/** R\u00e9sout une cl\u00e9 dans le dossier m\u00e9dia en bloquant toute sortie (path traversal). */
export function safeResolve(key: string): string {
  const base = mediaDir()
  const resolved = path.resolve(base, key)
  if (resolved !== base && !resolved.startsWith(base + path.sep)) {
    throw new Error('PATH_TRAVERSAL')
  }
  return resolved
}

export async function saveMedia(key: string, buffer: Buffer): Promise<void> {
  const target = safeResolve(key)
  await mkdir(path.dirname(target), { recursive: true })
  await writeFile(target, buffer)
}

export async function readMedia(key: string): Promise<Buffer> {
  return readFile(safeResolve(key))
}

export async function deleteMedia(key: string): Promise<void> {
  await unlink(safeResolve(key)).catch(() => {})
}
