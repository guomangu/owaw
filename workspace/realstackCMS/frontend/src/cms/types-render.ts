import type { CanvasNode, GlobalRegion, GlobalRegionsMap } from './types-canvas'
import type { CmsSite, SiteThemeConfig } from './types-base.js'
import type { CmsDocument, CmsDocumentPage } from './types-documents.js'
import type { CmsCardTemplate, CmsPage, CmsView } from './types-content.js'

/** Types de rendu public (RenderedPage, redirect, capabilities). */

export interface RenderedPage {
  site: CmsSite;
  siteTheme?: SiteThemeConfig;
  siteVariables?: Record<string, unknown>;
  path: string;
  page: CmsPage | null;
  entity: CmsDocument | null;
  routeParams: Record<string, string>;
  views: CmsView[];
  viewsData: Record<string, CmsDocumentPage>;
  cardTemplates: CmsCardTemplate[];
  seo: Record<string, unknown>;
  etag: string;
  resolvedTree?: CanvasNode[];
  canvasTree?: CanvasNode[];
  globalRegions?: GlobalRegion[] | GlobalRegionsMap;
  breadcrumbs?: { label?: string; title?: string; name?: string; href?: string; path?: string }[];
}

export interface RenderRedirect {
  redirect: { targetPath: string; httpCode: number };
  etag: string;
  resolvedTree?: CanvasNode[];
  canvasTree?: CanvasNode[];
  globalRegions?: GlobalRegion[] | GlobalRegionsMap;
}

export type CmsCapabilities = {
  protocolVersion: string;
  fieldTypes: string[];
  filterOperators: string[];
  widgets: string[];
  displayModes: string[];
  maxVisualCardDepth: number;
  sites: { slug: string; name: string; status: string }[];
  site?: unknown;
};
