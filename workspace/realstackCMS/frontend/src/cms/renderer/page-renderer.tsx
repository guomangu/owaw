import { useEffect } from 'react';
import { Link } from 'expo-router';
import { Platform, Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CanvasNode, CmsCardTemplate, CmsView, GlobalRegionsMap, RenderedPage } from '../types';
import { BreadcrumbScrollSpy, type BreadcrumbSection } from './breadcrumb-scrollspy';
import { RecursiveCard } from './recursive-card';
import { ViewRenderer } from './view-renderer';
import { CanvasRenderer } from './canvas-renderer';
import { PageBreadcrumbs } from './page-breadcrumbs';
const pickRegions = (regions: RenderedPage['globalRegions'], keys: ('header' | 'announcement' | 'sidebar' | 'footer')[]): CanvasNode[][] => !regions ? [] : Array.isArray(regions) ? regions.filter((r) => keys.some((k) => r.name.toLowerCase() === k)).map((r) => r.tree) : keys.flatMap((k) => (regions as GlobalRegionsMap)[k] ?? []);

/** Assemble les blocs L1 d'une page publique + fil d'Ariane ScrollSpy + SEO (titre). */
export function PageRenderer({ rendered }: { rendered: RenderedPage }) {
  const theme = useTheme();
  const { site, page, entity, views, viewsData, cardTemplates } = rendered;
  const templatesByUid = new Map<string, CmsCardTemplate>(cardTemplates.map((t) => [t.uid, t]));
  const canvasNodes = rendered.resolvedTree ?? rendered.canvasTree ?? (page as { tree?: CanvasNode[] } | null)?.tree ?? [];
  const headerRegions = pickRegions(rendered.globalRegions, ['header', 'announcement']);
  const footerRegions = pickRegions(rendered.globalRegions, ['sidebar', 'footer']);
  // Menu du site (site.navigation) : entrées { label, path } gérées par le template / l'atelier Pages.
  const navItems = (Array.isArray(site.navigation) ? site.navigation : [])
    .filter((v): v is { label: string; path: string } => typeof v === 'object' && v !== null && 'label' in v && 'path' in v)
    .map((v) => ({ label: String(v.label), path: String(v.path) }));

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.title = String(rendered.seo?.title ?? page?.title ?? site.name);
    }
  }, [rendered.seo, page?.title, site.name]);

  const sections: BreadcrumbSection[] = (page?.blocks ?? []).map((block, index) => ({
    id: `section-${index}`,
    label: block.title ?? block.type,
  }));

  return (
    <ScrollView style={[styles.screen, { backgroundColor: theme.background }]} contentContainerStyle={styles.container}>
      <View style={styles.inner}>
        {headerRegions.map((nodes, index) => <CanvasRenderer key={`hdr-${index}`} nodes={nodes} siteSlug={site.slug} />)}
        <BreadcrumbScrollSpy sections={[{ id: 'section-top', label: site.name }, ...sections]} />
        <PageBreadcrumbs breadcrumbs={rendered.breadcrumbs} siteSlug={site.slug} />
        {navItems.length ? (
          <View style={[styles.nav, { borderColor: theme.border }]}>
            {navItems.map((item) => (
              <Link key={item.path} href={`/s/${site.slug}${item.path === '/' ? '' : item.path}` as never} asChild>
                <Pressable accessibilityRole="link" style={StyleSheet.flatten([styles.navItem, { backgroundColor: theme.backgroundElement }])}>
                  <ThemedText style={{ color: theme.accent, fontWeight: '600' }}>{item.label}</ThemedText>
                </Pressable>
              </Link>
            ))}
          </View>
        ) : null}
        {page?.title ? (
          <View id="section-top" style={styles.hero}>
            <ThemedText type="title" style={styles.heroTitle}>
              {page.title}
            </ThemedText>
          </View>
        ) : null}
        {canvasNodes.length ? <CanvasRenderer nodes={canvasNodes} siteSlug={site.slug} data={Object.values(viewsData).flatMap((pageData) => pageData.items.map((item) => item.data))} /> : null}
        {page?.pageKind === 'entity_detail' && entity && !(page.blocks ?? []).some((block) => block.type === 'entity_detail') ? <RecursiveCard doc={entity} template={templatesByUid.get(cardTemplates[0]?.uid ?? '') ?? cardTemplates[0]} templatesByUid={templatesByUid} depth={1} siteSlug={site.slug} /> : null}
        {(page?.blocks ?? []).map((block, index) => (
          <View
            key={`${block.type}-${index}`}
            id={`section-${index}`}
            style={[styles.section, Platform.OS === 'web' ? ({ scrollMarginTop: 84 } as unknown as ViewStyle) : null]}>
            {block.title ? <ThemedText type="subtitle">{block.title}</ThemedText> : null}
            {block.type === 'hero' && block.text ? <ThemedText style={styles.body}>{block.text}</ThemedText> : null}
            {block.type === 'richtext' ? <ThemedText style={styles.body}>{block.text ?? ''}</ThemedText> : null}
            {block.type === 'view' && block.viewUid && viewsData[block.viewUid] ? (
              <ViewRenderer view={views.find((v) => v.uid === block.viewUid) ?? ({ uid: block.viewUid, name: block.viewUid ?? '', entityUid: '', queryConfig: {}, exposedFilters: [], displayMode: 'grid', cardTemplateUid: cardTemplates[0]?.uid ?? '' } as CmsView)} page={viewsData[block.viewUid]} templatesByUid={templatesByUid} siteSlug={site.slug} />
            ) : null}
            {block.type === 'entity_detail' && entity ? (
              <RecursiveCard doc={entity} template={templatesByUid.get(cardTemplates[0]?.uid ?? '') ?? cardTemplates[0]} templatesByUid={templatesByUid} depth={1} siteSlug={site.slug} />
            ) : null}
          </View>
        ))}
        {footerRegions.map((nodes, index) => <CanvasRenderer key={`ftr-${index}`} nodes={nodes} siteSlug={site.slug} />)}
      </View>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1 }, container: { alignItems: 'center', paddingHorizontal: Spacing.three, paddingVertical: Spacing.four },
  inner: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.four }, hero: { paddingTop: Spacing.two },
  heroTitle: { fontSize: 30, lineHeight: 38 }, body: { fontSize: 17, lineHeight: 25 }, section: { gap: Spacing.two },
  nav: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, paddingVertical: Spacing.two, borderBottomWidth: 1 },
  navItem: { minHeight: 40, paddingHorizontal: Spacing.three, borderRadius: 9999, justifyContent: 'center' },
});
