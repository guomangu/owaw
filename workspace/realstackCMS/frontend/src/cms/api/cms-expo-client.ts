import { cmsGet, cmsSend } from './client-base';

export interface ExpoApp {
  id: string;
  siteId: string;
  slug: string;
  name: string;
  createdAt: string;
}

export interface ExpoRelease {
  id: string;
  appId: string;
  channel: string;
  version: string;
  active: boolean;
  createdAt: string;
}

/** Client console Expo (SDUI/OTA) : apps, canaux, releases, rollback 1 clic, lien de preview. */
export const cmsExpo = {
  listApps: (siteSlug: string, signal?: AbortSignal) =>
    cmsGet<{ items: ExpoApp[] }>(`/api/v1/admin/sites/${siteSlug}/expo/apps`, signal),
  createApp: (siteSlug: string, body: { slug: string; name: string }, signal?: AbortSignal) =>
    cmsSend<ExpoApp>('POST', `/api/v1/admin/sites/${siteSlug}/expo/apps`, body, signal),
  patchApp: (siteSlug: string, appSlug: string, body: Record<string, unknown>, signal?: AbortSignal) =>
    cmsSend<ExpoApp>('PATCH', `/api/v1/admin/sites/${siteSlug}/expo/apps/${appSlug}`, body, signal),
  listReleases: (siteSlug: string, appSlug: string, signal?: AbortSignal) =>
    cmsGet<{ items: ExpoRelease[] }>(`/api/v1/admin/expo/apps/${appSlug}/releases`, signal),
  publishRelease: (siteSlug: string, appSlug: string, body: { channel: string; version: string }, signal?: AbortSignal) =>
    cmsSend<ExpoRelease>('POST', `/api/v1/admin/expo/apps/${appSlug}/releases`, body, signal),
  rollbackRelease: (siteSlug: string, appSlug: string, releaseId: string, signal?: AbortSignal) =>
    cmsSend<ExpoRelease>('POST', `/api/v1/admin/expo/apps/${appSlug}/releases/${releaseId}/rollback`, {}, signal),
  previewLink: (siteSlug: string, appSlug: string, signal?: AbortSignal) =>
    cmsGet<{ url: string }>(`/api/v1/admin/expo/apps/${appSlug}/preview-link`, signal),
  runtimeConfig: (appSlug: string, signal?: AbortSignal) => cmsGet<Record<string, unknown>>(`/api/v1/expo/${appSlug}/config`, signal),
  updatesManifest: (appSlug: string, signal?: AbortSignal) => cmsGet<Record<string, unknown>>(`/api/v1/expo/${appSlug}/updates`, signal),
};
