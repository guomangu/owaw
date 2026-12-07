import type { AliasRow, Page } from '../../src/cms/pages/page-repo.js'
import type { CardTemplate } from '../../src/cms/cards/card.types.js'
import type { ViewConfig } from '../../src/cms/views/view.types.js'
import { memoryCardStore } from './memory-card-store.js'
import { memoryViewStore } from './memory-view-store.js'
import { memoryPageStore } from './memory-page-store.js'
import { memoryAliasStore } from './memory-alias-store.js'
export function createMemoryPresentationStores() {
  const cards = new Map<string, CardTemplate>(), views = new Map<string, ViewConfig>(), pages = new Map<string, Page>(), aliases = new Map<string, AliasRow>()
  return { cards: memoryCardStore(cards), views: memoryViewStore(views), pages: memoryPageStore(pages), aliases: memoryAliasStore(aliases) }
}
