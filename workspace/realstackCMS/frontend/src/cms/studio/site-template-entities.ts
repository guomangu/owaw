import type { TemplateEntity } from './site-templates';

const articleEntity: TemplateEntity = {
  uid: 'article',
  displayName: 'Article',
  singularName: 'article',
  pluralName: 'articles',
  fields: [
    { name: 'title', label: 'Titre', fieldType: 'string' },
    { name: 'slug', label: 'Adresse web', fieldType: 'slug' },
    { name: 'excerpt', label: 'Résumé', fieldType: 'text' },
    { name: 'published-on', label: 'Date de publication', fieldType: 'date' },
  ],
};

const productEntity: TemplateEntity = {
  uid: 'product',
  displayName: 'Produit',
  singularName: 'produit',
  pluralName: 'produits',
  fields: [
    { name: 'name', label: 'Nom', fieldType: 'string' },
    { name: 'slug', label: 'Adresse web', fieldType: 'slug' },
    { name: 'price', label: 'Prix', fieldType: 'number' },
    { name: 'in-stock', label: 'En stock', fieldType: 'boolean' },
    { name: 'description', label: 'Description', fieldType: 'text' },
  ],
};

const placeEntity: TemplateEntity = {
  uid: 'place',
  displayName: 'Lieu',
  singularName: 'lieu',
  pluralName: 'lieux',
  fields: [
    { name: 'name', label: 'Nom', fieldType: 'string' },
    { name: 'slug', label: 'Adresse web', fieldType: 'slug' },
    { name: 'city', label: 'Ville', fieldType: 'string' },
    { name: 'location', label: 'Position GPS', fieldType: 'geo_point' },
  ],
};

export const TEMPLATE_ENTITIES = { articleEntity, productEntity, placeEntity } as const;
