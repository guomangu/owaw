/** Types documents (enveloppe canonique, page, vues). */

export interface CmsDocument {
  id: string;
  documentId: string;
  entityUid: string;
  slug: string | null;
  locale: string;
  status: string;
  data: Record<string, unknown>;
  relations: Record<string, CmsDocument | CmsDocument[] | { _circularRef: true; id: string }>;
  computed: Record<string, unknown>;
  version: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CmsDocumentPage {
  items: CmsDocument[];
  total: number;
  limit: number;
  offset: number;
}

export * from './types-render.js'
