import { deleteMedia, readMedia, saveMedia } from './media-storage.js'
import type { StorageDriver } from './storage-driver.js'

/** Stockage local sur disque (CMS_MEDIA_DIR, monté :z en conteneur Podman/SELinux). */
export class LocalDiskDriver implements StorageDriver {
  async put(key: string, buffer: Buffer): Promise<void> {
    await saveMedia(key, buffer)
  }

  async get(key: string): Promise<Buffer> {
    return readMedia(key)
  }

  async delete(key: string): Promise<void> {
    await deleteMedia(key)
  }
}
