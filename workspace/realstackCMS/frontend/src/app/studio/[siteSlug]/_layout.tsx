import { Tabs, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { StudioSiteSlugProvider, useStudioSiteSlugSource } from '@/cms/studio/use-studio-site-slug';

/**
 * Menu du bas du Studio, ordonné selon la ligne temporelle du projet (docs/14 §4) :
 * 1. Entités (structure) → 2. Vues (logique) → 3. Cartes → 4. Pages (forme)
 * → 5. Médias (données) → 6. Plus (réglages groupés : diffusion, équipe, outils).
 * Max 6 entrées visibles (loi de Hick) ; les ateliers avancés restent atteignables
 * via router.push depuis l'écran « Plus » (href: null).
 * Tant que le routeur n'a pas fourni `siteSlug`, aucun écran enfant n'est monté :
 * les pages fetcheraient `/api/v1/admin/sites/undefined/...` (404). Si le paramètre
 * reste absent (URL invalide), retour au hub /studio.
 */
export default function StudioSiteLayout() {
  const theme = useTheme();
  const router = useRouter();
  const siteSlug = useStudioSiteSlugSource();

  useEffect(() => {
    if (siteSlug) return;
    const timer = setTimeout(() => router.replace('/studio'), 2_000);
    return () => clearTimeout(timer);
  }, [siteSlug, router]);

  if (!siteSlug) return <View style={{ flex: 1, backgroundColor: theme.background }} />;

  return (
    <StudioSiteSlugProvider slug={siteSlug}>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: theme.accent,
          tabBarInactiveTintColor: theme.textSecondary,
          tabBarActiveBackgroundColor: theme.backgroundSelected,
          tabBarLabelStyle: { fontWeight: '600' },
          tabBarStyle: { backgroundColor: theme.surface, borderTopColor: theme.border },
          headerShown: false,
        }}>
        <Tabs.Screen name="entities" options={{ title: 'Entités' }} />
        <Tabs.Screen name="views" options={{ title: 'Vues' }} />
        <Tabs.Screen name="cards" options={{ title: 'Cartes' }} />
        <Tabs.Screen name="pages" options={{ title: 'Pages' }} />
        <Tabs.Screen name="media" options={{ title: 'Médias' }} />
        <Tabs.Screen name="plus" options={{ title: 'Plus' }} />
        <Tabs.Screen name="content/[entityUid]" options={{ title: 'Contenus', href: null }} />
        <Tabs.Screen name="components" options={{ title: 'Composants', href: null }} />
        <Tabs.Screen name="releases" options={{ title: 'Releases', href: null }} />
        <Tabs.Screen name="team" options={{ title: 'Équipe', href: null }} />
        <Tabs.Screen name="domains" options={{ title: 'Domaines', href: null }} />
        <Tabs.Screen name="webhooks" options={{ title: 'Webhooks', href: null }} />
        <Tabs.Screen name="mobile" options={{ title: 'Mobile', href: null }} />
        <Tabs.Screen name="ai" options={{ title: 'IA', href: null }} />
        <Tabs.Screen name="plugins" options={{ title: 'Extensions', href: null }} />
        <Tabs.Screen name="plugin/[name]" options={{ href: null }} />
      </Tabs>
    </StudioSiteSlugProvider>
  );
}
