import { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ThemedText } from '@/components/themed-text';
import { GlassSurface } from '@/components/glass-surface';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSitePage } from '@/cms/hooks/use-site-page';
import { useVisualEditing } from '@/hooks/use-visual-editing';
import { PageRenderer } from '@/cms/renderer/page-renderer';
import type { RenderRedirect } from '@/cms/types';
import { SiteSearchBar } from '@/cms/renderer/site-search-bar';

/**
 * Écran partagé des routes publiques d'un site :
 * - `s/[siteSlug]/index.tsx`   → /s/:siteSlug (path undefined → '/')
 * - `s/[siteSlug]/[...path].tsx` → /s/:siteSlug/* (path = string[])
 *
 * NB : un unique fichier `[[...path]].tsx` ne matche aucune URL (le segment
 * optionnel « [[...path]] » n'est pas converti en wildcard par le linking
 * d'expo-router → « Unmatched Route » sur toutes les pages /s/*).
 */
export function SitePageScreen() {
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ siteSlug?: string | string[]; path?: string | string[] }>();
  const siteSlug = Array.isArray(params.siteSlug) ? params.siteSlug[0] : params.siteSlug;
  const pathParam = Array.isArray(params.path) ? params.path.join('/') : params.path;
  const path = '/' + (pathParam ?? '');
  const { data, loading, error, reload } = useSitePage(siteSlug ?? '', path || '/');
  useVisualEditing();

  useEffect(() => {
    if (data && 'redirect' in data) {
      const redirect = (data as RenderRedirect).redirect;
      router.replace(`/s/${siteSlug}${redirect.targetPath === '/' ? '' : redirect.targetPath}`);
    }
  }, [data, router, siteSlug]);

  // Pas encore de slug : simple attente (aucune requête `/render/undefined`).
  if (!siteSlug) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }
  if (loading && !data) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <GlassSurface>
          <ActivityIndicator color={theme.accent} />
          <ThemedText style={styles.body}>Chargement du site {siteSlug}…</ThemedText>
        </GlassSurface>
      </View>
    );
  }
  if (error && !data) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <GlassSurface>
          <ThemedText style={styles.body}>{error}</ThemedText>
          <Pressable accessibilityRole="button" onPress={reload} style={[styles.retry, { backgroundColor: theme.accent }]}>
            <ThemedText style={styles.retryText}>Réessayer</ThemedText>
          </Pressable>
        </GlassSurface>
      </View>
    );
  }
  if (!data || 'redirect' in data) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }
  return <View style={{ flex: 1 }}><SiteSearchBar siteSlug={siteSlug} /><PageRenderer rendered={data} /></View>;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  body: { fontSize: 17 },
  retry: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: 9999, justifyContent: 'center' },
  retryText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
