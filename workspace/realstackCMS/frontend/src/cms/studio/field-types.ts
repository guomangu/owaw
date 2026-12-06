export interface FieldTypeInfo {
  type: string;
  label: string;
  hint: string;
}

/**
 * Catalogue vulgarisé des types de champ (inspiré du Content-Type Builder Strapi :
 * chaque type a un nom clair + une micro-aide, jamais de code brut affiché).
 */
export const FIELD_TYPE_LIST: FieldTypeInfo[] = [
  { type: 'string', label: 'Texte court', hint: 'Un titre, un nom… (une seule ligne)' },
  { type: 'text', label: 'Texte long', hint: 'Une description, un article…' },
  { type: 'number', label: 'Nombre', hint: 'Un prix, une quantité…' },
  { type: 'boolean', label: 'Oui / Non', hint: 'Un interrupteur activé ou non' },
  { type: 'date', label: 'Date', hint: 'Un événement, une publication…' },
  { type: 'email', label: 'E-mail', hint: 'Une adresse de contact' },
  { type: 'url', label: 'Lien web', hint: 'Une adresse https://…' },
  { type: 'slug', label: 'Identifiant web', hint: 'Pour l’URL (ex. mon-article)' },
  { type: 'enum', label: 'Liste de choix', hint: 'Ex. statut : brouillon, publié…' },
  { type: 'media', label: 'Image ou fichier', hint: 'Depuis la médiathèque' },
  { type: 'geo_point', label: 'Position GPS', hint: 'Un point sur la carte' },
  { type: 'relation', label: 'Lien vers une autre fiche', hint: 'Ex. un article → son auteur' },
];

export const fieldTypeLabel = (type: string): string => FIELD_TYPE_LIST.find((f) => f.type === type)?.label ?? type;
export const fieldTypeHint = (type: string): string => FIELD_TYPE_LIST.find((f) => f.type === type)?.hint ?? '';

/** Collection vs Single (équivalent « Collection type / Single type » de Strapi). */
export const ENTITY_KINDS: { kind: 'collection' | 'single'; label: string; hint: string }[] = [
  { kind: 'collection', label: 'Plusieurs fiches', hint: 'Ex. articles, produits, clients…' },
  { kind: 'single', label: 'Fiche unique', hint: 'Ex. page d’accueil, réglages du site…' },
];

export const entityKindLabel = (kind: string): string => ENTITY_KINDS.find((k) => k.kind === kind)?.label ?? kind;

/** Cardinalités de relation vulgarisées (équivalent du sélecteur de relation Strapi). */
export const CARDINALITY_LIST: { value: string; label: string }[] = [
  { value: 'manyToOne', label: 'Plusieurs vers un' },
  { value: 'oneToMany', label: 'Un vers plusieurs' },
  { value: 'oneToOne', label: 'Un vers un' },
  { value: 'manyToMany', label: 'Plusieurs vers plusieurs' },
];

export const cardinalityLabel = (value: string): string => CARDINALITY_LIST.find((c) => c.value === value)?.label ?? value;
