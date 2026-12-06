import { useCallback } from 'react';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { StudioBtn } from '@/cms/studio/studio-btn';
import { useRouter } from 'expo-router';
import { ScreenShell } from '@/cms/studio/screen-shell';
import { AsyncSection } from '@/components/async-section';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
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
  const router = useRouter();
  const slug = useStudioSiteSlug();
  const { data, loading, error: loadError, reload } = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.listPages(slug, s), [slug]), `admin:${slug}:pages`);
  const site = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.getSite(slug, s), [slug]), `admin:${slug}:site`);

  const removePage = (page: CmsPage) =>
    confirmAction('Supprimer la page', `Supprimer la page « ${page.title} » (${page.path}) ?`, () => {
      void cmsAdmin.deletePage(slug, page.id).then(reload);
    });

  return <ScreenShell title={`Pages & thème de /${slug}`}>
        <AsyncSection loading={loading} error={loadError} isEmpty={!data || data.items.length === 0} loadingLabel="Chargement des pages…" emptyTitle="Aucune page" emptyDescription="Créez une première page (lien public /s/<site>)." onRetry={reload}>
          {((data?.items ?? []) as CmsPage[]).map((page) => (
            <GlassSurface key={page.id} depth={2}>
              <ThemedText type="smallBold">{page.title}</ThemedText>
              <StudioBtn onPress={() => router.push(`/studio/${slug}/canvas?pageId=${page.id}` as never)}><ThemedText>Éditer dans Canvas</ThemedText></StudioBtn>
              <StudioBtn onPress={() => router.push(`/s/${slug}${page.path === '/' ? '' : page.path}` as never)}><ThemedText>Voir la page</ThemedText></StudioBtn>
              <ThemedText style={{ color: theme.textSecondary, fontSize: 13 }}>ADRESSE WEB</ThemedText>
              <ThemedText style={{ color: theme.textSecondary }}>/s/{slug}{page.path === '/' ? '' : page.path} — {STATUS_LABELS[page.status] ?? page.status}</ThemedText>
              <StudioBtn variant="danger" onPress={() => removePage(page)} {...agentProps('delete-page', page.slug)}>
                <ThemedText style={{ color: theme.danger, fontWeight: '600' }}>Supprimer la page</ThemedText>
              </StudioBtn>
            </GlassSurface>
          ))}
        </AsyncSection>
        <MenuEditor siteSlug={slug} navigation={site.data?.navigation} onSaved={site.reload} />
        <PageCreateBubble siteSlug={slug} onCreated={reload} />
        <ThemeTokenEditor siteSlug={slug} onSaved={reload} />
      
  </ScreenShell>;
}

