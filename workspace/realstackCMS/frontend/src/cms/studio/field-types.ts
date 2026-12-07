export interface FieldTypeInfo { type: string; label: string; hint: string }
export interface FieldTypeCategory { category: string; fields: FieldTypeInfo[] }
const field = (type: string, label: string, hint: string): FieldTypeInfo => ({ type, label, hint });
export const FIELD_TYPE_CATEGORIES: FieldTypeCategory[] = [
  { category: 'Essentiels', fields: [
    field('string', 'Texte court', 'Un titre, un nom…'), field('text', 'Texte long', 'Une description…'),
    field('richtext', 'Texte enrichi', 'Texte mis en forme'), field('number', 'Nombre', 'Valeur numérique'),
    field('integer', 'Entier', 'Nombre sans décimale'), field('decimal', 'Décimal', 'Nombre avec décimales'),
    field('boolean', 'Oui / Non', 'Interrupteur'), field('date', 'Date', 'Date calendrier'),
    field('datetime', 'Date et heure', 'Instant daté'), field('time', 'Heure', 'Heure de la journée'),
  ] },
  { category: 'Spécialisés', fields: [
    field('email', 'E-mail', 'Adresse de contact'), field('url', 'Lien web', 'Adresse HTTPS'),
    field('slug', 'Identifiant web', 'Pour une URL'), field('enum', 'Liste de choix', 'Choix prédéfinis'),
    field('password', 'Mot de passe', 'Valeur confidentielle'), field('color', 'Couleur', 'Code couleur'),
    field('json', 'JSON', 'Données structurées'), field('geo_point', 'Position GPS', 'Coordonnées'), field('taxonomy', 'Taxonomie', 'Terme classé'),
  ] },
  { category: 'Relations & Blocs', fields: [
    field('relation', 'Relation', 'Lien vers une fiche'), field('media', 'Image ou fichier', 'Médiathèque'),
    field('component', 'Composant', 'Bloc réutilisable'), field('blocks', 'Blocs', 'Blocs dynamiques'),
    field('matrix', 'Matrice de blocs', 'Blocs édités en cartes ou index'),
    field('computed', 'Calculé', 'Valeur dérivée'),
  ] },
];
export const FIELD_TYPE_LIST = FIELD_TYPE_CATEGORIES.flatMap((group) => group.fields);
export const fieldTypeLabel = (type: string): string => FIELD_TYPE_LIST.find((item) => item.type === type)?.label ?? type;
export const fieldTypeHint = (type: string): string => FIELD_TYPE_LIST.find((item) => item.type === type)?.hint ?? '';
export const ENTITY_KINDS: { kind: 'collection' | 'single'; label: string; hint: string }[] = [
  { kind: 'collection', label: 'Plusieurs fiches', hint: 'Ex. articles, produits, clients…' },
  { kind: 'single', label: 'Fiche unique', hint: 'Ex. page d’accueil, réglages du site…' },
];
export const entityKindLabel = (kind: string): string => ENTITY_KINDS.find((item) => item.kind === kind)?.label ?? kind;
export const CARDINALITY_LIST: { value: string; label: string }[] = [
  { value: 'manyToOne', label: 'Plusieurs vers un' }, { value: 'oneToMany', label: 'Un vers plusieurs' },
  { value: 'oneToOne', label: 'Un vers un' }, { value: 'manyToMany', label: 'Plusieurs vers plusieurs' },
];
export const cardinalityLabel = (value: string): string => CARDINALITY_LIST.find((item) => item.value === value)?.label ?? value;
