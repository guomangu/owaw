import { API_BASE_URL } from '@/lib/config';
import { cmsGet, cmsSend, requestJsonAuth } from './client-base';

export interface CmsMediaItem {
  id: string;
  siteId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  url: string;
  width: number | null;
  height: number | null;
  focalX: number;
  focalY: number;
  blurhash: string | null;
  altText: string;
  caption?: string;
  folderId?: string | null;
  variants: Record<string, unknown>;
}

export interface TransformParams {
  w?: number;
  h?: number;
  fit?: 'cover' | 'contain' | 'fill';
  format?: 'webp' | 'avif' | 'jpeg' | 'png';
  q?: number;
  blur?: number;
  preset?: string;
}

export function resolveMediaUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

/** Client DAM : liste/upload/suppression médias, URL de transformation, point focal. */
export const cmsMedia = {
  list: (siteSlug: string, signal?: AbortSignal, limit = 100) =>
    cmsGet<{ items: CmsMediaItem[]; total: number }>(`/api/v1/cms/${siteSlug}/media?limit=${Math.min(Math.max(1, limit), 200)}`, signal),
  get: (siteSlug: string, mediaId: string, signal?: AbortSignal) =>
    cmsGet<CmsMediaItem>(`/api/v1/cms/${siteSlug}/media/${mediaId}`, signal),
  upload: (siteSlug: string, file: Blob, alt: string, signal?: AbortSignal) => {
    const form = new FormData();
    form.append('file', file);
    form.append('alt', alt);
    return requestJsonAuth<CmsMediaItem>(`/api/v1/cms/${siteSlug}/media`, { method: 'POST', body: form, signal });
  },
  remove: (siteSlug: string, mediaId: string, signal?: AbortSignal) =>
    cmsSend('DELETE', `/api/v1/cms/${siteSlug}/media/${mediaId}`, undefined, signal),
  transformUrl: (siteSlug: string, mediaId: string, params: TransformParams = {}) => {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) qs.set(key, String(value));
    }
    const suffix = qs.size > 0 ? `?${qs.toString()}` : '';
    return `${API_BASE_URL}/api/v1/cms/${siteSlug}/media/${mediaId}/transform${suffix}`;
  },
  setFocal: (siteSlug: string, mediaId: string, focalX: number, focalY: number, signal?: AbortSignal) =>
    cmsSend('PATCH', `/api/v1/cms/${siteSlug}/media/${mediaId}/focal`, { focalX, focalY }, signal),
  folders: (site: string, signal?: AbortSignal) => cmsGet<{ items: { id: string; name: string; parentId?: string | null }[] }>(`/api/v1/cms/${site}/media-folders`, signal),
  createFolder: (site: string, name: string, parentId?: string | null) => cmsSend('POST', `/api/v1/cms/${site}/media-folders`, { name, parentId }),
  patchFolder: (site: string, id: string, body: Record<string, unknown>) => cmsSend('PATCH', `/api/v1/cms/${site}/media-folders/${id}`, body),
  deleteFolder: (site: string, id: string) => cmsSend('DELETE', `/api/v1/cms/${site}/media-folders/${id}`, undefined),
  patch: (site: string, id: string, body: Record<string, unknown>) => cmsSend('PATCH', `/api/v1/cms/${site}/media/${id}`, body),
  replace: (site: string, id: string, file: Blob) => { const form = new FormData(); form.append('file', file); return requestJsonAuth<CmsMediaItem>(`/api/v1/cms/${site}/media/${id}/replace`, { method: 'POST', body: form }); },
  bulkMove: (site: string, ids: string[], folderId: string | null) => cmsSend('POST', `/api/v1/cms/${site}/media-folders/bulk-move`, { ids, folderId }),
  bulkDelete: (site: string, ids: string[]) => cmsSend('POST', `/api/v1/cms/${site}/media/bulk-delete`, { ids }),
};
