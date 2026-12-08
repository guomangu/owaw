import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AsyncSection } from '@/components/async-section';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useStudioSites } from '@/cms/studio/use-studio-sites';
import { cmsAdmin } from '@/cms/api/cms-admin-client';
import { confirmAction } from '@/cms/studio/confirm-action';
import { SiteCreateBubble } from '@/cms/studio/site-create-bubble';
import { StartGuide } from '@/cms/studio/start-guide';
import { TemplatePicker } from '@/cms/studio/template-picker';
import { agentProps, emitAgentEvent } from '@/lib/agent-props';
import type { CmsSite } from '@/cms/types';

/** Hub Studio : cartes des sites + création progressive via modèles ou bulle 2 champs. */
export default function StudioScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [creating, setCreating] = useState(false);
  const { data, loading, error: loadError, errorCode, reload } = useStudioSites();

  const removeSite = (site: CmsSite) =>
    confirmAction('Supprimer le site', `Supprimer définitivement le site « ${site.name} » (/${site.slug}) ?`, () => {
      emitAgentEvent('delete-site', 'pending', site.slug);
      void cmsAdmin.deleteSite(site.slug).then(() => {
        emitAgentEvent('delete-site', 'success', site.slug);
        reload();
      }).catch(() => emitAgentEvent('delete-site', 'error', site.slug));
    });

  useEffect(() => {
    if (errorCode === 'SESSION_EXPIRED') router.replace('/login');
  }, [errorCode, router]);

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.background }]}
      contentContainerStyle={[styles.container, { paddingTop: Platform.OS === 'web' ? 88 : insets.top + Spacing.three, paddingBottom: insets.bottom + BottomTabInset + Spacing.four }]}>
      <View role={'main' as never} style={styles.inner}>
        <Head><title>Studio — RealStackCMS</title></Head>
        <View style={styles.headerRow}>
          <ThemedText accessibilityRole="header" aria-level={1} type="subtitle" style={styles.heading}>Studio</ThemedText>
          <Pressable accessibilityRole="button" onPress={() => setCreating((v) => !v)} {...agentProps('toggle-create-site', 'studio', creating)} style={[styles.tagButton, { backgroundColor: theme.accent }]}>
            <ThemedText style={styles.tagText}>{creating ? 'Fermer' : '+ Nouveau site'}</ThemedText>
          </Pressable>
        </View>
        {creating ? <SiteCreateBubble onCreated={reload} onClose={() => setCreating(false)} /> : <TemplatePicker onCreated={reload} />}
        {data && data.items.length > 0 ? <StartGuide slug={data.items[0].slug} /> : null}
        <AsyncSection loading={loading} error={loadError} isEmpty={!data || data.items.length === 0} loadingLabel="Chargement des sites…" emptyTitle="Aucun site" emptyDescription="Créez votre premier site avec un modèle ou + Nouveau site." onRetry={reload}>
          {(data?.items ?? []).map((site: CmsSite) => (
            <GlassSurface key={site.id}>
                <ThemedText type="smallBold">{site.name}</ThemedText>
                <ThemedText style={{ color: theme.textSecondary }}>/{site.slug} — {site.status}</ThemedText>
                <View style={styles.row}>
                  <Pressable accessibilityRole="link" onPress={() => router.push(`/s/${site.slug}`)} {...agentProps('open-public-site', site.slug)} style={[styles.miniTag, { backgroundColor: theme.backgroundElement }]}>
                    <ThemedText>Voir le site public</ThemedText>
                  </Pressable>
                  <Pressable accessibilityRole="button" onPress={() => removeSite(site)} {...agentProps('delete-site', site.slug)} style={[styles.miniTag, { backgroundColor: theme.dangerSoft }]}>
                    <ThemedText style={{ color: theme.danger, fontWeight: '600' }}>Supprimer</ThemedText>
                  </Pressable>
                </View>
              <Pressable accessibilityRole="button" onPress={() => router.push(`/studio/${site.slug}`)} {...agentProps('open-site-studio', site.slug)} style={[styles.miniTag, { backgroundColor: theme.accent }]}><ThemedText style={styles.tagText}>Ouvrir le Studio</ThemedText></Pressable>
            </GlassSurface>
          ))}
        </AsyncSection>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { alignItems: 'center', paddingHorizontal: Spacing.three },
  inner: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.three },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.two },
  heading: { fontSize: 26, lineHeight: 34 },
  tagButton: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center', alignItems: 'center' },
  tagText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  miniTag: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' },
});
