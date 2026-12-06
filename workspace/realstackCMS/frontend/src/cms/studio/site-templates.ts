import { TEMPLATE_ENTITIES } from './site-template-entities';
import { MORE_TEMPLATES } from './site-templates-more';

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

const { articleEntity } = TEMPLATE_ENTITIES;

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
        { title: 'Bienvenue sur mon blog', slug: 'bienvenue', excerpt: 'Premier article de démonstration.', 'published-on': '2026-12-01' },
        { title: 'Deuxième article', slug: 'deuxieme-article', excerpt: 'Un autre contenu exemple.', 'published-on': '2026-12-02' },
      ],
    },
  },
...MORE_TEMPLATES,
];
