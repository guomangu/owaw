import { cmsGet, cmsSend } from './client-base';

export interface SiteDomain {
  id: string;
  siteId: string;
  hostname: string;
  role: 'primary' | 'alias';
  redirectToPrimary: boolean;
  dnsStatus: string;
  verifiedAt: string | null;
  createdAt: string;
}

/** Client domaines personnalisés : CRUD, vérification DNS en 1 clic, domaine primaire (TLS Caddy on-demand). */
export const cmsDomains = {
  list: (siteSlug: string, signal?: AbortSignal) =>
    cmsGet<{ items: SiteDomain[] }>(`/api/v1/admin/sites/${siteSlug}/domains`, signal),
  create: (siteSlug: string, body: { hostname: string; role?: 'primary' | 'alias'; redirectToPrimary?: boolean }, signal?: AbortSignal) =>
    cmsSend<SiteDomain>('POST', `/api/v1/admin/sites/${siteSlug}/domains`, body, signal),
  patch: (siteSlug: string, domainId: string, body: Partial<{ role: 'primary' | 'alias'; redirectToPrimary: boolean }>, signal?: AbortSignal) =>
    cmsSend<SiteDomain>('PATCH', `/api/v1/admin/sites/${siteSlug}/domains/${domainId}`, body, signal),
  verify: (siteSlug: string, domainId: string, signal?: AbortSignal) =>
    cmsSend<SiteDomain>('POST', `/api/v1/admin/sites/${siteSlug}/domains/${domainId}/verify`, {}, signal),
  setPrimary: (siteSlug: string, domainId: string, signal?: AbortSignal) =>
    cmsSend<SiteDomain>('PATCH', `/api/v1/admin/sites/${siteSlug}/domains/${domainId}/primary`, {}, signal),
  remove: (siteSlug: string, domainId: string, signal?: AbortSignal) =>
    cmsSend('DELETE', `/api/v1/admin/sites/${siteSlug}/domains/${domainId}`, undefined, signal),
};
