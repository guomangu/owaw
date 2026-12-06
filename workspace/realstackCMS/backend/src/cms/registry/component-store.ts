import type { ComponentDef, ComponentInput, ComponentPatch } from './component.types.js'

/** Port de persistance des composants réutilisables par site (champs `component`/`blocks`). */
export interface ComponentStore {
  listBySite: (siteId: string) => Promise<ComponentDef[]>
  findByUid: (siteId: string, uid: string) => Promise<ComponentDef | null>
  create: (siteId: string, input: ComponentInput) => Promise<ComponentDef>
  update: (siteId: string, uid: string, patch: ComponentPatch) => Promise<ComponentDef>
  delete: (siteId: string, uid: string) => Promise<void>
}
