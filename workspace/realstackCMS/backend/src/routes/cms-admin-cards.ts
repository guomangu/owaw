import { Hono } from 'hono'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { SchemaRegistry } from '../cms/registry/schema-registry.js'
import type { CardStore } from '../cms/cards/card-repo.js'
import { validateCardTemplate } from '../cms/cards/card-validator.js'
import type { CardTemplate } from '../cms/cards/card.types.js'
import { CardInputSchema } from '../cms/presentation-schemas.js'
import { ApiError } from '../lib/errors.js'
import { siteIdOf } from './cms-helpers.js'

export interface AdminCardsDeps {
  sites: SiteStore
  cards: CardStore
  registry: SchemaRegistry
  authorizer?: Authorizer
}

/** CRUD admin des mod\u00e8les de cartes r\u00e9cursives (avec validation + warnings de profondeur). */
export function createAdminCardsRouter(deps: AdminCardsDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer
  const base = '/api/v1/admin/sites/:siteSlug/card-templates'

  router.get(base, async (c) => {
    await auth.authorize(c, 'cards:read')
    return c.json({ items: await deps.cards.listBySite(await siteIdOf(deps.sites, c)) })
  })

  router.post(base, async (c) => {
    await auth.authorize(c, 'cards:write')
    const sid = await siteIdOf(deps.sites, c)
    const input = CardInputSchema.parse(await c.req.json().catch(() => ({})))
    const card = await deps.cards.upsert(sid, input as never)
    const schema = await deps.registry.getSchema(sid)
    const result = validateCardTemplate(card as CardTemplate, {
      entityByUid: new Map(schema.entityTypes.map((e) => [e.uid, e])),
      cardByUid: new Map((await deps.cards.listBySite(sid)).map((x) => [x.uid, x])),
    })
    return c.json({ ...card, validation: result }, 201)
  })

  router.get(`${base}/:cardUid`, async (c) => {
    await auth.authorize(c, 'cards:read')
    const found = await deps.cards.findByUid(await siteIdOf(deps.sites, c), c.req.param('cardUid'))
    if (!found) throw new ApiError(404, 'CARD_NOT_FOUND', 'Carte introuvable.')
    return c.json(found)
  })

  router.delete(`${base}/:cardUid`, async (c) => {
    await auth.authorize(c, 'cards:write')
    const sid = await siteIdOf(deps.sites, c)
    await deps.cards.softDelete(sid, c.req.param('cardUid'))
    return c.json({ uid: c.req.param('cardUid'), deleted: true })
  })

  return router
}
