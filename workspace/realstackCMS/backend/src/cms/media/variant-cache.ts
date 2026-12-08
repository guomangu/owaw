import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { mediaDir } from './media-storage.js'
import type { TransformParams } from './media-transformer.js'

/** Empreinte stable des paramètres de transformation (clé de variante en cache). */
export function hashParams(params: TransformParams): string {
  return createHash('sha256').update(JSON.stringify(params)).digest('hex').slice(0, 24)
}

/** Chemin de cache disque d'une variante (sous CMS_MEDIA_DIR/variants, clé assainie). */
export function variantPathFor(storageKey: string, hash: string, ext: string): string {
  const safe = storageKey.replace(/[^a-zA-Z0-9._-]/g, '_')
  const suffix = /^\.(?:webp|avif|jpeg|png)$/.test(ext) ? ext : '.webp'
  const digest = /^[a-f0-9]{24,64}$/i.test(hash) ? hash : createHash('sha256').update(hash).digest('hex').slice(0, 24)
  return path.join(path.resolve(mediaDir(), 'variants'), `${safe}.${digest}${suffix}`)
}

export async function readVariant(filePath: string): Promise<Buffer | null> {
  try {
    return await readFile(filePath)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

export async function writeVariant(filePath: string, buffer: Buffer): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, buffer)
}
