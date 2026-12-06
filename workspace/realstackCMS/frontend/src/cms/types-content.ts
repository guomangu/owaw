/** Types contenu/presentation du CMS (cartes, vues, pages, documents, rendu). */

export type CardSlotName = 'header' | 'media' | 'body' | 'tags' | 'metrics' | 'children' | 'actions';

export interface FieldSlotBinding {
  id: string;
  kind: 'field';
  path: string;
  widget: string;
  microLabel?: string;
  hideIfEmpty?: boolean;
  maxLines?: number;
  format?: { prefix?: string; suffix?: string; currency?: string; aspectRatio?: string };
  editableInline?: boolean;
}

export interface ComputedSlotBinding {
  id: string;
  kind: 'computed';
  expression: string;
  widget: string;
  microLabel?: string;
  format?: { prefix?: string; suffix?: string };
}

export interface NestedCardSlotBinding {
  id: string;
  kind: 'nested_card';
  relationField: string;
  cardTemplateUid: string;
  layout: string;
  maxItems?: number;
  sort?: string;
  emptyText?: string;
  allowInlineCreate?: boolean;
}

export interface ActionSlotBinding {
  id: string;
  kind: 'action';
  label: string;
  icon?: string;
  actionType?: string;
  targetPathTemplate?: string;
}

export type CardSlotBinding = FieldSlotBinding | ComputedSlotBinding | NestedCardSlotBinding | ActionSlotBinding;

export interface CmsCardTemplate {
  id: string;
  uid: string;
  name: string;
  entityUid: string;
  defaultDepth: 1 | 2 | 3;
  layoutVariant: string;
  slots: Partial<Record<CardSlotName, CardSlotBinding[]>>;
}

export type DisplayMode = 'grid' | 'list' | 'map' | 'table' | 'kanban' | 'carousel';

export interface CmsView {
  uid: string;
  name: string;
  entityUid: string;
  queryConfig: Record<string, unknown>;
  exposedFilters: { field: string; label?: string; type?: string }[];
  displayMode: DisplayMode;
  cardTemplateUid: string;
  filterLogic?: 'ET' | 'OU';
  contextualFilters?: string[];
  viewMode?: 'card' | 'teaser' | 'mini_card' | 'row' | 'slot_template';
  paginationConfig?: { pageSize: number; page?: number };
}

export interface CmsPage {
  id: string;
  slug: string;
  path: string;
  title: string;
  pageKind: 'static' | 'collection' | 'entity_detail';
  boundEntityUid: string | null;
  tree?: import('./types-canvas.js').CanvasNode[];
  blocks: { type: string; viewUid?: string; title?: string; text?: string }[];
  seo: Record<string, unknown>;
  status: 'draft' | 'published';
  locale: string;
}

export * from './types-documents.js'
