import type { EntityTypeDef } from '../registry/registry.types.js'
import type { CardTemplate } from '../cards/card.types.js'
import type { ViewConfig } from '../views/view.types.js'
import type { Page } from '../pages/page-repo.js'
import type { Blueprint } from './blueprint.schema.js'

type BP = Blueprint

/** Mappers entité/carte/vue/page → sections Blueprint (export Config-as-Code). */
export const entityToBlueprint = (e: EntityTypeDef): BP['entityTypes'][number] => ({
  uid: e.uid,
  displayName: e.displayName,
  singularName: e.singularName,
  pluralName: e.pluralName,
  kind: e.kind,
  icon: e.icon,
  description: e.description,
  slugField: e.slugField,
  pathPattern: e.pathPattern,
  hasGeo: e.hasGeo,
  draftAndPublish: e.draftAndPublish,
  i18nEnabled: e.i18nEnabled,
  config: e.config,
  fields: e.fields.map((f) => ({
    name: f.name,
    label: f.label,
    fieldType: f.fieldType,
    required: f.required,
    uniqueValue: f.uniqueValue,
    indexed: f.indexed,
    searchable: f.searchable,
    localized: f.localized,
    defaultValue: f.defaultValue ?? undefined,
    validationRules: f.validationRules,
    relationConfig: f.relationConfig as never,
    uiHints: f.uiHints,
    tabName: f.tabName, widthPct: f.widthPct ?? 100, conditionJson: f.conditionJson,
    helpText: f.helpText, reusableFieldId: f.reusableFieldId,
    position: f.position,
  })),
})

export const cardToBlueprint = (c: CardTemplate): BP['cardTemplates'][number] => ({
  uid: c.uid,
  name: c.name,
  entityUid: c.entityUid,
  defaultDepth: c.defaultDepth,
  layoutVariant: c.layoutVariant,
  slots: c.slots as never,
  styleConfig: c.styleConfig,
  interactionConfig: c.interactionConfig,
})

export const viewToBlueprint = (v: ViewConfig): BP['views'][number] => ({
  uid: v.uid,
  name: v.name,
  entityUid: v.entityUid,
  queryConfig: v.queryConfig as never,
  exposedFilters: v.exposedFilters as never,
  displayMode: v.displayMode,
  cardTemplateUid: v.cardTemplateUid,
  layoutConfig: v.layoutConfig,
  cacheTtlSec: v.cacheTtlSec,
  filterLogic: v.filterLogic,
  viewMode: v.viewMode,
})

export const pageToBlueprint = (p: Page): BP['pages'][number] => ({
  slug: p.slug,
  path: p.path,
  title: p.title,
  pageKind: p.pageKind,
  boundEntityUid: p.boundEntityUid,
  blocks: p.blocks as never,
  tree: p.tree as never,
  seo: p.seo,
  status: p.status,
  locale: p.locale,
})
