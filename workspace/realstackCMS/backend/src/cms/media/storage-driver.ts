import { LocalDiskDriver } from './storage-local.js'
import { S3CompatibleDriver, type S3Config } from './storage-s3.js'

/** Contrat de stockage des médias (disque local dev/auto-hébergé ou objet S3/R2/MinIO). */
export interface StorageDriver {
  put: (key: string, buffer: Buffer, mimeType: string) => Promise<void>
  get: (key: string) => Promise<Buffer>
  delete: (key: string) => Promise<void>
}

/** Lit la config S3 depuis l'environnement (null si incomplète). */
export function s3ConfigFromEnv(env: NodeJS.ProcessEnv = process.env): S3Config | null {
  const endpoint = env.S3_ENDPOINT
  const bucket = env.S3_BUCKET
  if (!endpoint || !bucket || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) return null
  return {
    endpoint: endpoint.replace(/\/+$/, ''),
    bucket,
    region: env.S3_REGION || 'us-east-1',
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    forcePathStyle: env.S3_FORCE_PATH_STYLE !== 'false',
  }
}

/** Fabrique le driver selon CMS_STORAGE_DRIVER ('local' par défaut, 's3' si config S3 complète). */
export function createStorageDriver(env: NodeJS.ProcessEnv = process.env): StorageDriver {
  if (env.CMS_STORAGE_DRIVER === 's3') {
    const cfg = s3ConfigFromEnv(env)
    if (!cfg) {
      throw new Error('CMS_STORAGE_DRIVER=s3 mais config S3 incomplète (S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY).')
    }
    return new S3CompatibleDriver(cfg)
  }
  return new LocalDiskDriver()
}
