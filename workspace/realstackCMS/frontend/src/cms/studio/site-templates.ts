import { TEMPLATE_ENTITIES } from './site-template-entities';

export interface TemplateField {
  name: string;
  label: string;
  fieldType: string;
}

export interface TemplateEntity {
  uid: string;
  displayName: string;
  singularName: string;
  pluralName: string;
  fields: TemplateField[];
}

export interface TemplateNavItem {
  label: string;
  path: string;
}

export interface TemplatePage {
  slug: string;
  path: string;
  title: string;
  /** Divs principales de la page (sections L1 rendues par le renderer public). */
  blocks?: { type: string; title?: string; text?: string; viewUid?: string }[];
}

export interface SiteTemplate {
  id: string;
  name: string;
  icon: string;
  hint: string;
  entities: TemplateEntity[];
  /** Menu du site (site.navigation) : entrées label + chemin public. */
  navigation: TemplateNavItem[];
  pages: TemplatePage[];
  samples: Record<string, Record<string, unknown>[]>;
}

const { articleEntity, productEntity, placeEntity } = TEMPLATE_ENTITIES;

/** Modèles de départ « clé en main » en 1 clic (surpasse Strapi : pas d'écran vide au démarrage). */
export const SITE_TEMPLATES: SiteTemplate[] = [
  {
    id: 'blog',
    name: 'Blog',
    icon: '📝',
    hint: 'Articles avec titre, résumé et date — prêt à publier.',
    entities: [articleEntity],
    navigation: [
      { label: 'Accueil', path: '/' },
      { label: 'Articles', path: '/articles' },
    ],
    pages: [
      {
        slug: 'accueil',
        path: '/',
        title: 'Accueil',
        blocks: [
          { type: 'hero', title: 'Bienvenue', text: 'Mon blog — des articles réguliers.' },
          { type: 'view', viewUid: 'view-article', title: 'Derniers articles' },
        ],
      },
      {
        slug: 'articles',
        path: '/articles',
        title: 'Articles',
        blocks: [{ type: 'view', viewUid: 'view-article', title: 'Tous les articles' }],
      },
    ],
    samples: {
      article: [
        { title: 'Bienvenue sur mon blog', slug: 'bienvenue', excerpt: 'Premier article de démonstration.', publishedAt: '2026-12-01' },
        { title: 'Deuxième article', slug: 'deuxieme-article', excerpt: 'Un autre contenu exemple.', publishedAt: '2026-12-02' },
      ],
    },
  },
  {
    id: 'vitrine',
    name: 'Vitrine',
    icon: '🏪',
    hint: 'Produits avec prix et stock pour présenter une offre.',
    entities: [productEntity],
    navigation: [
      { label: 'Accueil', path: '/' },
      { label: 'Catalogue', path: '/catalogue' },
    ],
    pages: [
      {
        slug: 'accueil',
        path: '/',
        title: 'Accueil',
        blocks: [
          { type: 'hero', title: 'Ma vitrine', text: 'Découvrez nos produits.' },
          { type: 'view', viewUid: 'view-product', title: 'Produits phares' },
        ],
      },
      {
        slug: 'catalogue',
        path: '/catalogue',
        title: 'Catalogue',
        blocks: [{ type: 'view', viewUid: 'view-product', title: 'Tout le catalogue' }],
      },
    ],
    samples: {
      product: [
        { name: 'Produit exemple A', slug: 'produit-a', price: 19.9, inStock: true, description: 'Description de démonstration.' },
        { name: 'Produit exemple B', slug: 'produit-b', price: 49.0, inStock: false, description: 'Autre produit de démonstration.' },
      ],
    },
  },
  {
    id: 'annuaire',
    name: 'Annuaire',
    icon: '📍',
    hint: 'Lieux avec ville et position GPS, affichables sur une carte.',
    entities: [placeEntity],
    navigation: [
      { label: 'Accueil', path: '/' },
      { label: 'Carte', path: '/carte' },
    ],
    pages: [
      {
        slug: 'accueil',
        path: '/',
        title: 'Accueil',
        blocks: [
          { type: 'hero', title: 'Annuaire', text: 'Retrouvez tous les lieux référencés.' },
          { type: 'view', viewUid: 'view-place', title: 'Lieux récents' },
        ],
      },
      {
        slug: 'carte',
        path: '/carte',
        title: 'Carte',
        blocks: [{ type: 'view', viewUid: 'view-place', title: 'Carte des lieux' }],
      },
    ],
    samples: {
      place: [
        { name: 'Bureau exemple', slug: 'bureau-exemple', city: 'Colmar', location: { lat: 48.08, lng: 7.36, label: 'Colmar' } },
      ],
    },
  },
];
