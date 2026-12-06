import { cmsSend } from './client-base';
import { cmsAdmin } from './cms-admin-client';
import type { CmsSite } from '../types';

/** Client i18n : traduction assistée d'un document + configuration des locales du site. */
export const cmsI18n = {
  translate: (siteSlug: string, entityUid: string, docId: string, targetLocale: string, translations?: Record<string, unknown>, signal?: AbortSignal) =>
    cmsSend(
      'POST',
      `/api/v1/cms/${siteSlug}/${entityUid}/${docId}/translate`,
      { targetLocale, ...(translations ? { translations } : {}) },
      signal
    ),
  /** Met à jour defaultLocale / locales / localeFallback du site. */
  patchLocales: (siteSlug: string, body: { defaultLocale?: string; locales?: string[]; localeFallback?: Record<string, string> }, signal?: AbortSignal) =>
    cmsAdmin.patchSite(siteSlug, body, signal) as Promise<CmsSite>,
};
