import { Tabs, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import { useTheme } from '@/hooks/use-theme';
import { cmsAuth } from '@/cms/api/cms-auth-client';
import { StudioSiteSlugProvider, useStudioSiteSlugSource } from '@/cms/studio/use-studio-site-slug';
import { StudioTabIcon } from '@/cms/studio/tab-icons';
import { ErrorBoundaryView } from '@/components/ErrorBoundaryView';
import { CraftSidebar } from '@/cms/studio/craft-sidebar';

export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  return <ErrorBoundaryView error={error} retry={retry} />;
}
/** Six primary tabs stay visible; secondary tools remain reachable from the Studio sidebar.
 * Wait for siteSlug before mounting screens to prevent requests to an undefined site.
 */
export default function StudioSiteLayout() {
  const theme = useTheme();
  const router = useRouter();
  const siteSlug = useStudioSiteSlugSource();
  const [sessionSlug, setSessionSlug] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const [sidebarWidth, setSidebarWidth] = useState(240);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onWidth = (event: Event) => setSidebarWidth((event as CustomEvent<number>).detail);
    window.addEventListener('craft-sidebar-width', onWidth);
    return () => window.removeEventListener('craft-sidebar-width', onWidth);
  }, []);

  useEffect(() => {
    if (!siteSlug) return;
    let active = true;
    cmsAuth.session().then((session) => {
      if (!active) return;
      if (!session.authenticated) router.replace('/login');
      else setSessionSlug(siteSlug);
    }).catch(() => { if (active) router.replace('/login'); });
    return () => { active = false; };
  }, [siteSlug, router]);

  useEffect(() => {
    if (siteSlug) return;
    const timer = setTimeout(() => router.replace('/studio'), 2_000);
    return () => clearTimeout(timer);
  }, [siteSlug, router]);

  if (!siteSlug || sessionSlug !== siteSlug) return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  return (
    <StudioSiteSlugProvider slug={siteSlug}>
      <View style={{ flex: 1 }}>
      <CraftSidebar slug={siteSlug} />
      <View style={{ flex: 1, paddingLeft: Platform.OS === 'web' && width >= 760 ? sidebarWidth : 0 }}>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: theme.accent,
          tabBarInactiveTintColor: theme.textSecondary,
          tabBarActiveBackgroundColor: theme.backgroundSelected,
          tabBarLabelStyle: { fontWeight: '600' },
          tabBarStyle: Platform.OS === 'web' ? { display: 'none' } : { backgroundColor: theme.surface, borderTopColor: theme.border },
          headerShown: false,
        }}>
        <Tabs.Screen name="entries" options={{ title: 'Entrées', href: null }} /><Tabs.Screen name="entities" options={{ title: 'Entités', tabBarIcon: ({ color }) => <StudioTabIcon name="entities" color={color} /> }} /><Tabs.Screen name="views" options={{ title: 'Vues', tabBarIcon: ({ color }) => <StudioTabIcon name="views" color={color} /> }} /><Tabs.Screen name="cards" options={{ title: 'Cartes', tabBarIcon: ({ color }) => <StudioTabIcon name="cards" color={color} /> }} /><Tabs.Screen name="pages" options={{ title: 'Pages', tabBarIcon: ({ color }) => <StudioTabIcon name="pages" color={color} /> }} /><Tabs.Screen name="media" options={{ title: 'Médias', tabBarIcon: ({ color }) => <StudioTabIcon name="media" color={color} /> }} /><Tabs.Screen name="plus" options={{ title: 'Plus', tabBarIcon: ({ color }) => <StudioTabIcon name="plus" color={color} /> }} />
        <Tabs.Screen name="analytics" options={{ title: 'Statistiques', href: null }} /><Tabs.Screen name="commerce" options={{ title: 'Commerce', href: null }} /><Tabs.Screen name="crm" options={{ title: 'CRM et infolettres', href: null }} /><Tabs.Screen name="bookings" options={{ title: 'Réservations', href: null }} /><Tabs.Screen name="connectors" options={{ title: 'Connecteurs', href: null }} /><Tabs.Screen name="automations" options={{ title: 'Automatisations', href: null }} /><Tabs.Screen name="subscriptions" options={{ title: 'Abonnements', href: null }} /><Tabs.Screen name="courses" options={{ title: 'Cours', href: null }} /><Tabs.Screen name="tickets" options={{ title: 'Assistance', href: null }} /><Tabs.Screen name="events" options={{ title: 'Événements', href: null }} /><Tabs.Screen name="flags" options={{ title: 'Confidentialité et RGPD', href: null }} />
        <Tabs.Screen name="affiliates" options={{ title: 'Affiliés', href: null }} /><Tabs.Screen name="roadmap" options={{ title: 'Roadmap', href: null }} />
        <Tabs.Screen name="jobs" options={{ title: 'Emplois', href: null }} /><Tabs.Screen name="galleries" options={{ title: 'Galeries', href: null }} /><Tabs.Screen name="api-keys" options={{ title: 'Clés API', href: null }} />
        <Tabs.Screen name="quotes" options={{ title: 'Devis', href: null }} /><Tabs.Screen name="surveys" options={{ title: 'Sondages NPS', href: null }} /><Tabs.Screen name="vault" options={{ title: 'Coffre sécurisé', href: null }} /><Tabs.Screen name="classifieds" options={{ title: 'Annonces', href: null }} /><Tabs.Screen name="certificates" options={{ title: 'Certificats', href: null }} /><Tabs.Screen name="emails" options={{ title: 'Campagnes e-mail', href: null }} /><Tabs.Screen name="esign" options={{ title: 'Signatures électroniques', href: null }} /><Tabs.Screen name="redirects" options={{ title: 'Redirections', href: null }} /><Tabs.Screen name="licenses" options={{ title: 'Licences', href: null }} /><Tabs.Screen name="podcasts" options={{ title: 'Podcasts', href: null }} /><Tabs.Screen name="status-page" options={{ title: 'Page de statut', href: null }} /><Tabs.Screen name="experiments" options={{ title: 'Tests A/B', href: null }} /><Tabs.Screen name="social" options={{ title: 'Réseaux sociaux', href: null }} /><Tabs.Screen name="portal" options={{ title: 'Portail client', href: null }} /><Tabs.Screen name="invoices" options={{ title: 'Factures', href: null }} /><Tabs.Screen name="geo-locator" options={{ title: 'Géolocalisation', href: null }} /><Tabs.Screen name="consent" options={{ title: 'Consentement', href: null }} /><Tabs.Screen name="feedback" options={{ title: 'Feedback', href: null }} /><Tabs.Screen name="smart-tables" options={{ title: 'Tableaux', href: null }} /><Tabs.Screen name="brand-kit" options={{ title: 'Identité de marque', href: null }} /><Tabs.Screen name="webhook-portal" options={{ title: 'Portail webhook', href: null }} /><Tabs.Screen name="onboarding" options={{ title: 'Prise en main', href: null }} /><Tabs.Screen name="task-runner" options={{ title: 'File des tâches', href: null }} /><Tabs.Screen name="loyalty" options={{ title: 'Loyalty', href: null }} /><Tabs.Screen name="importers" options={{ title: 'Importations', href: null }} />
        <Tabs.Screen name="gamification" options={{ title: 'Badges', href: null }} /><Tabs.Screen name="qa" options={{ title: 'Forum questions-réponses', href: null }} /><Tabs.Screen name="fundraisers" options={{ title: 'Financement participatif', href: null }} /><Tabs.Screen name="chat" options={{ title: 'Chat', href: null }} /><Tabs.Screen name="scheduler" options={{ title: 'Calendrier éditorial', href: null }} /><Tabs.Screen name="knowledge" options={{ title: 'Glossaire & FAQ', href: null }} /><Tabs.Screen name="directory" options={{ title: 'Annuaire', href: null }} /><Tabs.Screen name="shortlinks" options={{ title: 'Liens courts', href: null }} /><Tabs.Screen name="alerts" options={{ title: 'Health Alerts', href: null }} /><Tabs.Screen name="seo-audit" options={{ title: 'SEO & a11y', href: null }} />
        <Tabs.Screen name="content/[entityUid]" options={{ title: 'Contenus', href: null }} />
        <Tabs.Screen name="components" options={{ title: 'Composants', href: null }} />
        <Tabs.Screen name="releases" options={{ title: 'Versions', href: null }} />
        <Tabs.Screen name="team" options={{ title: 'Équipe', href: null }} />
        <Tabs.Screen name="domains" options={{ title: 'Domaines', href: null }} />
        <Tabs.Screen name="theme" options={{ title: 'Thème & Variables', href: null }} />
        <Tabs.Screen name="webhooks" options={{ title: 'Webhooks', href: null }} />
        <Tabs.Screen name="forms" options={{ title: 'Formulaires', href: null }} />
        <Tabs.Screen name="mobile" options={{ title: 'Mobile', href: null }} />
        <Tabs.Screen name="ai" options={{ title: 'IA', href: null }} />
        <Tabs.Screen name="plugins" options={{ title: 'Extensions', href: null }} />
        <Tabs.Screen name="plugin/[name]" options={{ href: null }} />
        <Tabs.Screen name="workflows" options={{ href: null }} />
        <Tabs.Screen name="api-mapper" options={{ href: null }} />
        <Tabs.Screen name="flows" options={{ href: null }} />
        <Tabs.Screen name="graphql" options={{ href: null }} /><Tabs.Screen name="staging" options={{ href: null }} />
        <Tabs.Screen name="audit-logs" options={{ href: null }} />
        <Tabs.Screen name="transfer" options={{ href: null }} />
        <Tabs.Screen name="end-users" options={{ href: null }} />
        <Tabs.Screen name="settings" options={{ href: null }} />
        <Tabs.Screen name="canvas" options={{ title: 'Canvas', href: null }} />
        <Tabs.Screen name="taxonomies" options={{ title: 'Taxonomies', href: null }} />
        <Tabs.Screen name="code-components" options={{ title: 'Code Components', href: null }} />
        <Tabs.Screen name="index" options={{ href: null }} /><Tabs.Screen name="dashboard" options={{ href: null }} /><Tabs.Screen name="utilities" options={{ href: null }} />
      </Tabs>
      </View>
      </View>
    </StudioSiteSlugProvider>
  );
}
