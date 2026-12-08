import { useEffect, useMemo, useState } from 'react';
import { Link } from 'expo-router';
import { Platform, Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { CanvasNode, CmsCardTemplate, CmsView, GlobalRegionsMap, RenderedPage } from '../types';
import { BreadcrumbScrollSpy, type BreadcrumbSection } from './breadcrumb-scrollspy';
import { RecursiveCard } from './recursive-card';
import { ViewRenderer } from './view-renderer';
import { CanvasRenderer } from './canvas-renderer';
import { PageBreadcrumbs } from './page-breadcrumbs';
import type { SiteThemeConfig } from '../types-base';
import { SiteBackdrop } from './site-backdrop';
import { ThemeOverrideContext } from '@/hooks/theme-override-context';
import { readStoredVisitorMode, resolveEffectiveThemeColors, syncDocumentThemeVars, ThemeModeContext, ThemeModeSwitcher, writeStoredVisitorMode, type ThemeMode } from './theme-mode-switcher';
import { SiteVarsContext } from './site-vars-context';
const pickRegions = (regions: RenderedPage['globalRegions'], keys: ('header' | 'announcement' | 'sidebar' | 'footer')[]): CanvasNode[][] => !regions ? [] : Array.isArray(regions) ? regions.filter((r) => keys.some((k) => r.name.toLowerCase() === k)).map((r) => r.tree) : keys.flatMap((k) => (regions as GlobalRegionsMap)[k] ?? []);

export function PageRenderer({ rendered }: { rendered: RenderedPage }) {
  const { site, page, entity, views, viewsData, cardTemplates } = rendered;
  const siteTheme = (rendered.siteTheme ?? site.themeTokens) as unknown as Partial<SiteThemeConfig>;
  const [mode, setMode] = useState<ThemeMode>(() => readStoredVisitorMode(site.slug) ?? siteTheme.mode ?? 'dark');
  const colors = useMemo(() => resolveEffectiveThemeColors(mode, siteTheme), [mode, siteTheme]);
  const templatesByUid = new Map<string, CmsCardTemplate>(cardTemplates.map((t) => [t.uid, t]));
  const canvasNodes = rendered.resolvedTree ?? rendered.canvasTree ?? (page as { tree?: CanvasNode[] } | null)?.tree ?? [];
  const canvasData = [...(entity ? [{ ...entity.data, id: entity.id, entityUid: entity.entityUid, route_entity: { ...entity, ...entity.data, id: entity.id, entityUid: entity.entityUid } }] : []), ...Object.values(viewsData).flatMap((pageData) => pageData.items.map((item) => item.data))];
  const headerRegions = pickRegions(rendered.globalRegions, ['header', 'announcement']);
  const footerRegions = pickRegions(rendered.globalRegions, ['sidebar', 'footer']);
  const navItems = (Array.isArray(site.navigation) ? site.navigation : [])
    .filter((v): v is { label: string; path: string } => typeof v === 'object' && v !== null && 'label' in v && 'path' in v)
    .map((v) => ({ label: String(v.label), path: String(v.path) }));
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.title = String(rendered.seo?.title ?? page?.title ?? site.name);
    const description = typeof rendered.seo?.description === 'string' ? rendered.seo.description : '';
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (description) { meta ??= document.head.appendChild(document.createElement('meta')); meta.name = 'description'; meta.content = description; }
    const canonical = typeof rendered.seo?.canonical === 'string' ? rendered.seo.canonical : '';
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) { link ??= document.head.appendChild(document.createElement('link')); link.rel = 'canonical'; link.href = canonical; }
  }, [rendered.seo, page?.title, site.name]);
  useEffect(() => { writeStoredVisitorMode(site.slug, mode); }, [site.slug, mode]);
  useEffect(() => { syncDocumentThemeVars(colors); }, [colors]);
  const sections: BreadcrumbSection[] = (page?.blocks ?? []).map((block, index) => ({ id: `section-${index}`, label: block.title ?? block.type }));
  return (
    <SiteVarsContext.Provider value={{ ...site.siteVariables, ...siteTheme.variables?.customVars }}><ThemeModeContext.Provider value={{ mode, onChange: setMode }}><ThemeOverrideContext.Provider value={{ background: colors.background, backgroundElement: colors.surface, surface: colors.surface, text: colors.text, textSecondary: colors.text, border: colors.border, accent: colors.accent }}>
    <ScrollView style={[styles.screen, { backgroundColor: colors.background }]} contentContainerStyle={styles.container}>
      <SiteBackdrop theme={siteTheme} />
      <View style={styles.inner}>
        {headerRegions.map((nodes, index) => <CanvasRenderer key={`hdr-${index}`} nodes={nodes} siteSlug={site.slug} />)}
        <BreadcrumbScrollSpy sections={[{ id: 'section-top', label: site.name }, ...sections]} />
        {siteTheme.allowUserModeSwitch !== false ? <ThemeModeSwitcher mode={mode} onChange={setMode} /> : null}
        <PageBreadcrumbs breadcrumbs={rendered.breadcrumbs} siteSlug={site.slug} />
        {navItems.length ? (
          <View style={[styles.nav, { borderColor: colors.border }]}>
            {navItems.map((item) => (
              <Link key={item.path} href={`/s/${site.slug}${item.path === '/' ? '' : item.path}` as never} asChild>
                <Pressable accessibilityRole="link" style={StyleSheet.flatten([styles.navItem, { backgroundColor: colors.surface }])}>
                  <ThemedText style={{ color: colors.accent, fontWeight: '600' }}>{item.label}</ThemedText>
                </Pressable>
              </Link>
            ))}
            <Link href={`/s/${site.slug}/compte` as never} asChild><Pressable accessibilityRole="link" style={StyleSheet.flatten([styles.navItem, { backgroundColor: colors.surface }])}><ThemedText style={{ color: colors.accent, fontWeight: '600' }}>Mon compte</ThemedText></Pressable></Link>
          </View>
        ) : null}
        {page?.title ? (
          <View id="section-top" style={styles.hero}>
            <ThemedText type="title" style={[styles.heroTitle, { color: colors.text }]}>
              {page.title}
            </ThemedText>
          </View>
        ) : null}
        {canvasNodes.length ? <CanvasRenderer nodes={canvasNodes} siteSlug={site.slug} data={canvasData} /> : null}
        {page?.pageKind === 'entity_detail' && entity && !(page.blocks ?? []).some((block) => block.type === 'entity_detail') ? <RecursiveCard doc={entity} template={templatesByUid.get(cardTemplates[0]?.uid ?? '') ?? cardTemplates[0]} templatesByUid={templatesByUid} depth={1} siteSlug={site.slug} /> : null}
        {(page?.blocks ?? []).map((block, index) => (
          <View
            key={`${block.type}-${index}`}
            id={`section-${index}`}
            style={[styles.section, Platform.OS === 'web' ? ({ scrollMarginTop: 84 } as unknown as ViewStyle) : null]}>
            {block.title ? <ThemedText type="subtitle" style={{ color: colors.text }}>{block.title}</ThemedText> : null}
            {block.type === 'hero' && block.text ? <ThemedText style={[styles.body, { color: colors.text }]}>{block.text}</ThemedText> : null}
            {block.type === 'richtext' ? <ThemedText style={[styles.body, { color: colors.text }]}>{block.text ?? ''}</ThemedText> : null}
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
    </ThemeOverrideContext.Provider></ThemeModeContext.Provider></SiteVarsContext.Provider>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1 }, container: { alignItems: 'center', paddingHorizontal: Spacing.three, paddingVertical: Spacing.four }, inner: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.four }, hero: { paddingTop: Spacing.two },
  heroTitle: { fontSize: 30, lineHeight: 38 }, body: { fontSize: 17, lineHeight: 25 }, section: { gap: Spacing.two }, nav: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, paddingVertical: Spacing.two, borderBottomWidth: 1 }, navItem: { minHeight: 40, paddingHorizontal: Spacing.three, borderRadius: 9999, justifyContent: 'center' },
});
