import type { Context } from 'hono'
import { ApiError } from '../../lib/errors.js'
import { tryAuthorize, type Authorizer } from '../auth/authorizer.js'

/** Gate du mode preview authentifié (D10) : `x-preview-token` valide OU acteur `content:read`. */
export async function assertPreviewAllowed(c: Context, auth: Authorizer, previewToken: string | undefined): Promise<void> {
  const tokenOk = !!previewToken && c.req.header('x-preview-token') === previewToken
  const actor = await tryAuthorize(auth, c, 'content:read')
  if (!tokenOk && !actor) throw new ApiError(401, 'PREVIEW_TOKEN_REQUIRED', 'Token de preview requis pour sourceMap=1.')
}
