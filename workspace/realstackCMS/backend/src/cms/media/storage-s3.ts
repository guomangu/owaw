import type { StorageDriver } from './storage-driver.js'
import { sha256Hex, signRequestV4 } from './s3-signer.js'

export interface S3Config {
  endpoint: string
  bucket: string
  region: string
  accessKeyId: string
  secretAccessKey: string
  forcePathStyle?: boolean
}

export interface S3DriverDeps {
  fetchImpl?: typeof fetch
  now?: () => Date
}

/** Driver S3 compatible (AWS S3, Cloudflare R2, MinIO, Scaleway) — signature SigV4, style path par défaut. */
export class S3CompatibleDriver implements StorageDriver {
  constructor(
    private readonly cfg: S3Config,
    private readonly deps: S3DriverDeps = {}
  ) {}

  private objectUrl(key: string): URL {
    const base = new URL(this.cfg.endpoint)
    const prefix = base.pathname.replace(/\/+$/, '')
    if (this.cfg.forcePathStyle === false) {
      return new URL(`${base.protocol}//${this.cfg.bucket}.${base.host}${prefix}/${key}`)
    }
    return new URL(`${prefix}/${this.cfg.bucket}/${key}`, base)
  }

  private async request(method: string, key: string, body?: Buffer, contentType?: string): Promise<Response> {
    const url = this.objectUrl(key)
    const payloadHash = sha256Hex(body ?? Buffer.alloc(0))
    const headers = signRequestV4(
      { method, url, headers: { 'content-type': contentType ?? 'application/octet-stream' }, payloadHash, region: this.cfg.region, date: this.deps.now?.() },
      { accessKeyId: this.cfg.accessKeyId, secretAccessKey: this.cfg.secretAccessKey }
    )
    const fetchImpl = this.deps.fetchImpl ?? fetch
    return fetchImpl(url, { method, headers, body: body ? new Uint8Array(body) : undefined })
  }

  async put(key: string, buffer: Buffer, mimeType: string): Promise<void> {
    const res = await this.request('PUT', key, buffer, mimeType)
    if (!res.ok) throw new Error(`S3_PUT_FAILED:${res.status}`)
  }

  async get(key: string): Promise<Buffer> {
    const res = await this.request('GET', key)
    if (res.status === 404) {
      const err = new Error('STORAGE_NOT_FOUND') as Error & { code: string }
      err.code = 'STORAGE_NOT_FOUND'
      throw err
    }
    if (!res.ok) throw new Error(`S3_GET_FAILED:${res.status}`)
    return Buffer.from(await res.arrayBuffer())
  }

  async delete(key: string): Promise<void> {
    const res = await this.request('DELETE', key)
    if (!res.ok && res.status !== 404) throw new Error(`S3_DELETE_FAILED:${res.status}`)
  }
}
