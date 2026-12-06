import type { CmsDocument, CmsEntityType } from '../types';

/** G\u00e9n\u00e8re un document de d\u00e9mo typ\u00e9 selon les champs de l'entit\u00e9 (aper\u00e7u Studio). */
export function sampleDocFor(entity: CmsEntityType, index = 0): CmsDocument {
  const data: Record<string, unknown> = {};
  for (const field of entity.fields) {
    switch (field.fieldType) {
      case 'string':
      case 'slug':
        data[field.name] = `${entity.singularName} exemple ${index + 1}`;
        break;
      case 'text':
        data[field.name] = 'Texte de d\u00e9monstration généré localement pour l\u2019aper\u00e7u.';
        break;
      case 'number':
      case 'integer':
        data[field.name] = (index + 1) * 10;
        break;
      case 'boolean':
        data[field.name] = index % 2 === 0;
        break;
      case 'date':
        data[field.name] = '2026-11-30';
        break;
      case 'enum':
        data[field.name] = 'option-a';
        break;
      case 'geo_point':
        data[field.name] = { lat: 48.58 + index * 0.01, lng: 7.75, label: 'Colmar' };
        break;
      case 'media':
        data[field.name] = null;
        break;
      default:
        data[field.name] = null;
    }
  }
  return {
    id: `sample-${index}`,
    documentId: `sample-doc-${index}`,
    entityUid: entity.uid,
    slug: `${entity.uid}-exemple-${index + 1}`,
    locale: 'fr',
    status: 'published',
    data,
    relations: {},
    computed: {},
    version: 1,
    publishedAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
