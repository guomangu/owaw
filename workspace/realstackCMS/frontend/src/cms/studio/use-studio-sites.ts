import { useCallback } from 'react';

import { ClientApiError } from '@/lib/api';
import { cmsAuth } from '@/cms/api/cms-auth-client';
import { cmsAdmin } from '@/cms/api/cms-admin-client';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';

/**
 * Liste des sites du Studio : vérifie d'abord la session via l'endpoint public
 * `/api/v1/auth/session` (toujours 200). Sans session, on n'appelle JAMAIS
 * `/api/v1/admin/sites` — pas de 401 ni de refresh 401 en console — et on laisse
 * studio.tsx rediriger sur `SESSION_EXPIRED`.
 */
export function useStudioSites() {
  const fetcher = useCallback(async (signal: AbortSignal) => {
    const session = await cmsAuth.session(signal);
    if (!session.authenticated) throw new ClientApiError(401, 'SESSION_EXPIRED', 'Session requise.');
    return cmsAdmin.listSites(signal);
  }, []);
  return useCmsQuery(fetcher, 'admin:sites');
}
