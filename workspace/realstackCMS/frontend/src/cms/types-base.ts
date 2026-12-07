/** Types partag\u00e9s du CMS (miroir des enveloppes backend /api/v1/*). */

export interface CmsSite {
  id: string;
  slug: string;
  name: string;
  domain: string | null;
  defaultLocale: string;
  locales: string[];
  localeFallback: Record<string, string>;
  themeTokens: Record<string, unknown>;
  siteVariables?: Record<string, unknown>;
  navigation: unknown[];
  seoDefaults: Record<string, unknown>;
  status: 'draft' | 'published' | 'archived';
}
export interface SiteThemeConfig {
  mode: 'dark' | 'dim' | 'light';
  allowUserModeSwitch?: boolean;
  colors: { background: string; surface: string; text: string; border: string; accent: string };
  variables: { backgroundImageUrl?: string; backgroundVideoUrl?: string; logoUrl?: string; customVars: Record<string, unknown> };
}

export interface CmsField {
  name: string;
  label: string;
  fieldType: string;
  required: boolean;
  private?: boolean;
  configurable?: boolean;
  uniqueValue?: boolean;
  localized?: boolean;
  validationRules?: Record<string, unknown>;
  componentUid?: string;
  uiHints?: Record<string, unknown>;
  allowedComponents?: string[];
  relationConfig?: { targetEntityUid: string; cardinality: string; inverseField?: string; onDelete?: string } | null;
}

export interface CmsComponentField {
  name: string;
  label: string;
  fieldType: string;
  required: boolean;
  validationRules: Record<string, unknown>;
  uiHints: Record<string, unknown>;
  position: number;
}

export interface CmsComponent {
  id: string;
  siteId: string;
  uid: string;
  displayName: string;
  category?: string;
  description: string | null;
  fields: CmsComponentField[];
  createdAt: string;
  updatedAt: string;
}

export interface CmsRelease {
  id: string;
  siteId: string;
  name: string;
  description: string | null;
  status: 'draft' | 'scheduled' | 'published' | 'rolled_back';
  scheduledAt: string | null;
  publishedAt: string | null;
  rolledBackAt: string | null;
  createdAt: string;
}

export interface CmsReleaseItem {
  id: string;
  releaseId: string;
  docRowId: string;
  entityUid: string;
  snapshot: Record<string, unknown>;
  previousSnapshot: Record<string, unknown> | null;
}

export interface CmsEntityType {
  uid: string;
  displayName: string;
  singularName: string;
  pluralName: string;
  kind: 'collection' | 'single';
  icon: string;
  hasGeo: boolean;
  fields: CmsField[];
  groupId?: string | null;
  draftAndPublish?: boolean;
  i18nEnabled?: boolean;
  slugField?: string | null;
  pathPattern?: string;
  mainField?: string | null;
  listConfig?: Record<string, unknown>;
  editConfig?: Record<string, unknown>;
}
