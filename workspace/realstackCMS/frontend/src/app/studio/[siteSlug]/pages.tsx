import { useCallback } from 'react';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AsyncSection } from '@/components/async-section';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsAdmin } from '@/cms/api/cms-admin-client';
import { confirmAction } from '@/cms/studio/confirm-action';
import { MenuEditor } from '@/cms/studio/menu-editor';
import { PageCreateBubble } from '@/cms/studio/page-create-bubble';
import { ThemeTokenEditor } from '@/cms/studio/theme-token-editor';
import { STATUS_LABELS } from '@/cms/studio/workflow';
import { agentProps } from '@/lib/agent-props';
import type { CmsPage } from '@/cms/types';

/** Atelier 4 — Pages, sections L1 et Design Tokens avec garde-fou WCAG AA. */
export default function PagesScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const slug = useStudioSiteSlug();
  const { data, loading, error: loadError, reload } = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.listPages(slug, s), [slug]), `admin:${slug}:pages`);
  const site = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.getSite(slug, s), [slug]), `admin:${slug}:site`);

  const removePage = (page: CmsPage) =>
    confirmAction('Supprimer la page', `Supprimer la page « ${page.title} » (${page.path}) ?`, () => {
      void cmsAdmin.deletePage(slug, page.id).then(reload);
    });

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.background }]}
      contentContainerStyle={[styles.container, { paddingTop: Platform.OS === 'web' ? 24 : insets.top + Spacing.two, paddingBottom: insets.bottom + BottomTabInset + Spacing.four }]}>
      <View style={styles.inner}>
        <ThemedText type="subtitle" style={styles.heading}>Pages & thème de /{slug}</ThemedText>
        <AsyncSection loading={loading} error={loadError} isEmpty={!data || data.items.length === 0} loadingLabel="Chargement des pages…" emptyTitle="Aucune page" emptyDescription="Créez une première page (lien public /s/<site>)." onRetry={reload}>
          {((data?.items ?? []) as CmsPage[]).map((page) => (
            <GlassSurface key={page.id} depth={2}>
              <ThemedText type="smallBold">{page.title}</ThemedText>
              <ThemedText style={{ color: theme.textSecondary, fontSize: 13 }}>ADRESSE WEB</ThemedText>
              <ThemedText style={{ color: theme.textSecondary }}>/s/{slug}{page.path === '/' ? '' : page.path} — {STATUS_LABELS[page.status] ?? page.status}</ThemedText>
              <Pressable accessibilityRole="button" onPress={() => removePage(page)} {...agentProps('delete-page', page.slug)} style={styles.deletePage}>
                <ThemedText style={{ color: theme.danger, fontWeight: '600' }}>Supprimer la page</ThemedText>
              </Pressable>
            </GlassSurface>
          ))}
        </AsyncSection>
        <MenuEditor siteSlug={slug} navigation={site.data?.navigation} onSaved={site.reload} />
        <PageCreateBubble siteSlug={slug} onCreated={reload} />
        <ThemeTokenEditor siteSlug={slug} onSaved={reload} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { alignItems: 'center', paddingHorizontal: Spacing.three },
  inner: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.three },
  heading: { fontSize: 24, lineHeight: 32 },
  deletePage: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});
