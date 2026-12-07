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

export function buildPlusGroups(slug: string): MenuGroup[] {
  return [
    {
      title: 'Mettre en ligne',
      intent: 'Rendre votre site accessible aux visiteurs.',
      items: [
        { label: 'Thème & Variables', hint: 'Personnalisez les couleurs, médias et variables du site.', route: `/studio/${slug}/theme` },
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
        { label: 'Workflows', hint: 'Validez vos contenus par étapes.', route: `/studio/${slug}/workflows` },
        { label: 'API Mapper', hint: 'Mappez des sources externes vers vos entités.', route: `/studio/${slug}/api-mapper` },
        { label: 'Visual flows', hint: 'Assemblez des automatisations visuelles.', route: `/studio/${slug}/flows` },
        { label: 'GraphQL Playground', hint: 'Exécutez et sauvegardez des requêtes GraphQL.', route: `/studio/${slug}/graphql` }, { label: 'Content Staging', hint: 'Comparez et promouvez vos environnements.', route: `/studio/${slug}/staging` },
        { label: 'Journal d’activité', hint: 'Consultez les actions récentes.', route: `/studio/${slug}/audit-logs` },
        { label: 'Statistiques', hint: 'Suivez les visites et événements de votre site.', route: `/studio/${slug}/analytics` },
        { label: 'Commerce', hint: 'Gérez vos produits, coupons et commandes.', route: `/studio/${slug}/commerce` },
        { label: 'CRM & Newsletters', hint: 'Gérez vos contacts et campagnes email.', route: `/studio/${slug}/crm` },
        { label: 'Réservations', hint: 'Gérez les services et rendez-vous.', route: `/studio/${slug}/bookings` },
        { label: 'Connecteurs', hint: 'Synchronisez et fédérez des sources externes.', route: `/studio/${slug}/connectors` },
        { label: 'Automatisations', hint: 'Déclenchez des actions sur les événements.', route: `/studio/${slug}/automations` },
        { label: 'Abonnements', hint: 'Configurez les plans et suivez les abonnés.', route: `/studio/${slug}/subscriptions` },
        { label: 'Cours', hint: 'Publiez vos cours et gérez les inscriptions.', route: `/studio/${slug}/courses` },
        { label: 'Support', hint: 'Traitez les demandes de vos clients.', route: `/studio/${slug}/tickets` },
        { label: 'Événements', hint: 'Publiez des événements et suivez les RSVP.', route: `/studio/${slug}/events` },
        { label: 'Flags & GDPR', hint: 'Gérez les fonctionnalités et demandes de données.', route: `/studio/${slug}/flags` },
        { label: 'Affiliés', hint: 'Suivez vos partenaires et leurs conversions.', route: `/studio/${slug}/affiliates` },
        { label: 'Roadmap & Changelog', hint: 'Partagez les prochaines étapes et nouveautés.', route: `/studio/${slug}/roadmap` },
        { label: 'Offres d’emploi', hint: 'Publiez des offres et consultez les candidatures.', route: `/studio/${slug}/jobs` },
        { label: 'Galeries média', hint: 'Organisez et publiez vos images.', route: `/studio/${slug}/galleries` },
        { label: 'Clés API & Usage', hint: 'Gérez les accès API et suivez leur utilisation.', route: `/studio/${slug}/api-keys` },
        { label: 'Devis B2B', hint: 'Consultez et traitez les demandes de devis.', route: `/studio/${slug}/quotes` },
        { label: 'Glossaire & FAQ', hint: 'Gérez les définitions et réponses fréquentes.', route: `/studio/${slug}/knowledge` },
        { label: 'Annuaire & avis', hint: 'Gérez les fiches et évaluations publiques.', route: `/studio/${slug}/directory` },
        { label: 'Liens courts & QR', hint: 'Créez des liens suivis et partageables.', route: `/studio/${slug}/shortlinks` },
        { label: 'Health Alerts', hint: 'Surveillez les URLs importantes.', route: `/studio/${slug}/alerts` },
        { label: 'SEO & a11y Audit', hint: 'Repérez les améliorations de référencement et accessibilité.', route: `/studio/${slug}/seo-audit` },
        { label: 'Gamification & Badges', hint: 'Récompensez les contributions de votre communauté.', route: `/studio/${slug}/gamification` },
        { label: 'Forum Q&A', hint: 'Modérez les questions et réponses.', route: `/studio/${slug}/qa` },
        { label: 'Crowdfunding', hint: 'Suivez les campagnes et contributions.', route: `/studio/${slug}/fundraisers` },
        { label: 'Chat en direct', hint: 'Consultez et modérez les salons.', route: `/studio/${slug}/chat` },
        { label: 'Calendrier éditorial', hint: 'Planifiez et annulez les publications.', route: `/studio/${slug}/scheduler` },
        { label: 'Sondages NPS', hint: 'Mesurez la satisfaction des visiteurs.', route: `/studio/${slug}/surveys` },
        { label: 'Coffre sécurisé', hint: 'Stockez des secrets accessibles aux administrateurs.', route: `/studio/${slug}/vault` },
        { label: 'Petites annonces', hint: 'Modérez les annonces de la communauté.', route: `/studio/${slug}/classifieds` },
        { label: 'Certificats', hint: 'Émettez des certificats vérifiables.', route: `/studio/${slug}/certificates` },
        { label: 'Email Studio', hint: 'Créez et envoyez des campagnes email.', route: `/studio/${slug}/emails` },
        { label: 'E-Signatures', hint: 'Suivez les demandes de signature électronique.', route: `/studio/${slug}/esign` },
        { label: 'Redirections HTTP', hint: 'Gérez les redirections permanentes et temporaires.', route: `/studio/${slug}/redirects` },
        { label: 'Licences numériques', hint: 'Émettez et révoquez les licences.', route: `/studio/${slug}/licenses` },
        { label: 'Podcasts RSS', hint: 'Publiez les épisodes de votre flux podcast.', route: `/studio/${slug}/podcasts` },
        { label: 'Status Page', hint: 'Communiquez sur la disponibilité des services.', route: `/studio/${slug}/status-page` },
        { label: 'A/B Experiments', hint: 'Comparez des variantes et gérez les expériences.', route: `/studio/${slug}/experiments` },
        { label: 'Social Syndication', hint: 'Publiez et suivez vos contenus sociaux.', route: `/studio/${slug}/social` },
        { label: 'Client Portal', hint: 'Suivez projets clients et jalons.', route: `/studio/${slug}/portal` },
        { label: 'Invoices HTML', hint: 'Créez et consultez des factures imprimables.', route: `/studio/${slug}/invoices` }, { label: 'Geo Locator', hint: 'Gérez les points de vente et leur localisation.', route: `/studio/${slug}/geo-locator` }, { label: 'Consent CMP', hint: 'Configurez les préférences et consentements.', route: `/studio/${slug}/consent` }, { label: 'Feedback', hint: 'Animez les idées et votes de vos visiteurs.', route: `/studio/${slug}/feedback` }, { label: 'Smart Tables', hint: 'Créez des tables de données réutilisables.', route: `/studio/${slug}/smart-tables` }, { label: 'Brand Kit', hint: 'Centralisez les couleurs et éléments de marque.', route: `/studio/${slug}/brand-kit` }, { label: 'Webhook Portal', hint: 'Suivez les livraisons et rejouez les échecs.', route: `/studio/${slug}/webhook-portal` }, { label: 'Onboarding Tours', hint: 'Guidez vos visiteurs dans les premières étapes.', route: `/studio/${slug}/onboarding` }, { label: 'Task Runner', hint: 'Créez et exécutez vos tâches.', route: `/studio/${slug}/task-runner` }, { label: 'Loyalty & Gift Cards', hint: 'Gérez fidélité, points et cartes cadeau.', route: `/studio/${slug}/loyalty` }, { label: 'Data Importers', hint: 'Importez des données et suivez leur progression.', route: `/studio/${slug}/importers` },
        { label: 'Transfert', hint: 'Importez ou exportez les données.', route: `/studio/${slug}/transfer` },
        { label: 'Utilisateurs finaux', hint: 'Gérez les comptes publics.', route: `/studio/${slug}/end-users` },
        { label: 'Réglages', hint: 'Profil et configuration email.', route: `/studio/${slug}/settings` },
        { label: 'Canvas visuel', hint: 'Composez vos pages sans code.', route: `/studio/${slug}/canvas` },
        { label: 'Formulaires (Webform)', hint: 'Créez des formulaires et collectez les réponses.', route: `/studio/${slug}/forms` },
        { label: 'Taxonomies', hint: 'Classez les contenus par vocabulaire.', route: `/studio/${slug}/taxonomies` },
        { label: 'Lab Code Components', hint: 'Créez des composants sandboxés.', route: `/studio/${slug}/code-components` },
        { label: 'Intelligence artificielle', hint: 'Générez du contenu avec l’IA (clés d’accès requises).', route: `/studio/${slug}/ai` },
      ],
    },
  ];
}
