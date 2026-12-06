export interface MenuItem {
  label: string;
  hint: string;
  route: string;
}

export interface MenuGroup {
  title: string;
  intent: string;
  items: MenuItem[];
}

/** Groupes « grouper les groupes » (docs/14 §2) : chaque groupe a une intention en 1 ligne. */
export function buildPlusGroups(slug: string): MenuGroup[] {
  return [
    {
      title: 'Mettre en ligne',
      intent: 'Rendre votre site accessible aux visiteurs.',
      items: [
        { label: 'Domaines', hint: 'L’adresse web de votre site (ex. monsite.fr).', route: `/studio/${slug}/domains` },
        { label: 'Automatisations', hint: 'Quand un événement arrive → faire une action automatiquement.', route: `/studio/${slug}/webhooks` },
      ],
    },
    {
      title: 'Travailler à plusieurs',
      intent: 'Choisir qui peut voir ou modifier votre site.',
      items: [{ label: 'Équipe', hint: 'Invitez des membres et définissez leurs accès.', route: `/studio/${slug}/team` }],
    },
    {
      title: 'Applications mobiles',
      intent: 'Publier votre site en application iOS / Android.',
      items: [
        { label: 'Mobile', hint: 'Configurez l’app Android / iOS de votre site.', route: `/studio/${slug}/mobile` },
        { label: 'Releases', hint: 'Les versions publiées de votre application.', route: `/studio/${slug}/releases` },
      ],
    },
    {
      title: 'Outils avancés',
      intent: 'Pour aller plus loin quand vous en aurez besoin.',
      items: [
        { label: 'Composants', hint: 'Blocs réutilisables dans vos pages.', route: `/studio/${slug}/components` },
        { label: 'Extensions', hint: 'Ajoutez des fonctionnalités à votre site.', route: `/studio/${slug}/plugins` },
        { label: 'Intelligence artificielle', hint: 'Générez du contenu avec l’IA (clés d’accès requises).', route: `/studio/${slug}/ai` },
      ],
    },
  ];
}
