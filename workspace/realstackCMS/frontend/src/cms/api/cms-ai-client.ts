import type { CmsCapabilities } from '../types';
import { API_BASE_URL, cmsGet, cmsSend } from './client-base';

/** Client AI Control Plane : capabilities, blueprint, snapshots, export, MCP. */
export const cmsAi = {
  async llms(signal?: AbortSignal): Promise<string> {
    const response = await fetch(`${API_BASE_URL}/api/v1/ai/llms.txt`, { signal });
    if (!response.ok) throw new Error('Guide indisponible.');
    return response.text();
  },
  diffSnapshot: (snapshotId: string) => cmsGet<Record<string, unknown>>(`/api/v1/ai/snapshots/${encodeURIComponent(snapshotId)}/diff`),
  auditLinks: (siteSlug: string) => cmsGet<{ brokenCount: number; checkedCount: number; issues: { target: string; reason: string }[] }>(`/api/v1/admin/sites/${siteSlug}/audit/links`),
  capabilities(siteSlug?: string, signal?: AbortSignal): Promise<CmsCapabilities> {
    const params = siteSlug ? `?siteSlug=${encodeURIComponent(siteSlug)}` : '';
    return cmsGet(`/api/v1/ai/capabilities${params}`, signal);
  },
  openapi(siteSlug?: string, signal?: AbortSignal): Promise<unknown> {
    const params = siteSlug ? `?siteSlug=${encodeURIComponent(siteSlug)}` : '';
    return cmsGet(`/api/v1/openapi.json${params}`, signal);
  },
  applyBlueprint(body: Record<string, unknown>, signal?: AbortSignal): Promise<unknown> {
    return cmsSend('POST', '/api/v1/ai/blueprint', body, signal);
  },
  compileSitePreset(payload: { preset: string; slug: string; name: string; brandColor: string; locales: string[]; seedCount: number; dryRun: boolean }, signal?: AbortSignal): Promise<unknown> {
    return cmsSend('POST', '/api/v1/ai/site-presets/compile', payload, signal);
  },
  exportSite(siteSlug: string, includeDocuments = false, signal?: AbortSignal): Promise<unknown> {
    return cmsGet(`/api/v1/ai/export/${siteSlug}?includeDocuments=${includeDocuments}`, signal);
  },
  rollback(snapshotId: string, signal?: AbortSignal): Promise<unknown> {
    return cmsSend('POST', `/api/v1/ai/snapshots/${snapshotId}/rollback`, {}, signal);
  },
  listSnapshots(siteSlug: string, signal?: AbortSignal): Promise<{ items: unknown[] }> {
    return cmsGet(`/api/v1/ai/snapshots?siteSlug=${siteSlug}`, signal);
  },
  mcp(body: unknown, signal?: AbortSignal): Promise<unknown> {
    return cmsSend('POST', '/api/v1/ai/mcp', body, signal);
  },
};
