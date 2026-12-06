import type { CmsDocumentPage, RenderedPage, RenderRedirect } from '../types';
import { API_BASE_URL } from '@/lib/config';
import { cmsGet, cmsSend } from './client-base';

/** Client de rendu public : /api/v1/render/:site/* avec support ETag/304. */
export const cmsRender = {
  async resolve(siteSlug: string, path: string, locale = 'fr', etag?: string, signal?: AbortSignal): Promise<{ data: RenderedPage | RenderRedirect; etag: string | null; notModified: boolean }> {
    const params = new URLSearchParams({ path, locale });
    const headers: Record<string, string> = { accept: 'application/json' };
    if (etag) headers['if-none-match'] = etag;
    const response = await fetch(`${API_BASE_URL}/api/v1/render/${siteSlug}/resolve?${params.toString()}`, {
      headers,
      signal,
    });
    if (response.status === 304) return { data: null as never, etag: etag ?? null, notModified: true };
    const body = (await response.json()) as RenderedPage | RenderRedirect;
    return { data: body, etag: response.headers.get('etag'), notModified: false };
  },
  executeView(siteSlug: string, viewUid: string, params: Record<string, unknown>, signal?: AbortSignal): Promise<CmsDocumentPage> {
    return cmsSend('POST', `/api/v1/render/${siteSlug}/views/${viewUid}/execute`, params, signal);
  },
  sitemap(siteSlug: string): Promise<string> {
    return cmsGet(`/api/v1/render/${siteSlug}/sitemap.xml`) as unknown as Promise<string>;
  },
};

void cmsGet
