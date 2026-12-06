export const CARD_SLOTS = ['header', 'media', 'body', 'tags', 'metrics', 'children', 'actions'] as const
export type CardSlotName = (typeof CARD_SLOTS)[number]

export const FIELD_WIDGETS = [
  'title', 'subtitle', 'paragraph', 'richtext',
  'tag_status', 'tag_context', 'tag_location', 'tag_list',
  'metric', 'metric_tag', 'date_relative', 'date_formatted',
  'image', 'avatar', 'gallery', 'mini_map',
  'relation_chips', 'count_badge', 'action_link', 'key_value_tags',
] as const
export type FieldWidgetType = (typeof FIELD_WIDGETS)[number]

export interface FieldSlotBinding {
  id: string
  kind: 'field'
  path: string
  widget: FieldWidgetType
  microLabel?: string
  hideIfEmpty?: boolean
  maxLines?: number
  format?: { prefix?: string; suffix?: string; currency?: string; aspectRatio?: '16/9' | '4/3' | '1/1' }
  editableInline?: boolean
}

export interface ComputedSlotBinding {
  id: string
  kind: 'computed'
  expression: string
  widget: 'metric' | 'metric_tag' | 'tag_context'
  microLabel?: string
  format?: { prefix?: string; suffix?: string }
}

export interface NestedCardSlotBinding {
  id: string
  kind: 'nested_card'
  relationField: string
  cardTemplateUid: string
  layout: 'stack' | 'grid' | 'carousel'
  columns?: { mobile: 1 | 2; tablet: 1 | 2 | 3; desktop: 1 | 2 | 3 | 4 }
  maxItems?: number
  sort?: string
  emptyText?: string
  allowInlineCreate?: boolean
}

export interface ActionSlotBinding {
  id: string
  kind: 'action'
  label: string
  icon?: string
  actionType: 'navigate_detail' | 'open_url' | 'trigger_harvest' | 'custom_event'
  targetPathTemplate?: string
}

export type CardSlotBinding = FieldSlotBinding | ComputedSlotBinding | NestedCardSlotBinding | ActionSlotBinding

export interface CardTemplate {
  id: string
  siteId: string
  uid: string
  name: string
  entityUid: string
  defaultDepth: 1 | 2 | 3
  layoutVariant: 'stack' | 'row' | 'hero' | 'compact' | 'map_pin' | 'kanban'
  slots: Partial<Record<CardSlotName, CardSlotBinding[]>>
  styleConfig: Record<string, unknown>
  interactionConfig: Record<string, unknown>
  version: number
}

export const MAX_VISUAL_CARD_DEPTH = 3
