import { useCallback, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsAdmin } from '@/cms/api/cms-admin-client';
import { cmsContent } from '@/cms/api/cms-content-client';
import { DisplayModePicker, type StudioDisplayMode } from '@/cms/studio/display-mode-picker';
import { DocCreateBubble } from '@/cms/studio/doc-create-bubble';
import { DocEditorOverlay } from '@/cms/studio/doc-editor-overlay';
import { ContentDocGrid } from '@/cms/studio/content-doc-grid';
import { LivePreviewPane } from '@/cms/studio/live-preview-pane';
import { usePreviewEdit } from '@/cms/studio/use-preview-edit';
import { agentProps } from '@/lib/agent-props';
import type { CmsCardTemplate } from '@/cms/types';
import { styles } from '@/cms/studio/styles/content-entity-styles';

/** Atelier Contenus : création de fiches + cartes + édition inline (verrou, workflow, révisions, i18n). */
export default function ContentScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ siteSlug: string; entityUid: string }>();
  const slug = useStudioSiteSlug();
  const entityUid = String(params.entityUid);
  const [mode, setMode] = useState<StudioDisplayMode>('grid');
  const [creating, setCreating] = useState(false);

  const cards = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.listCards(slug, s), [slug]), `admin:${slug}:cards`);
  const docs = useCmsQuery(useCallback((s: AbortSignal) => cmsContent.list(slug, entityUid, { status: 'all', limit: 50, populate: ['*'] }, s), [slug, entityUid]), `cms:${slug}:${entityUid}:${mode}`);
  const site = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.getSite(slug, s), [slug]), `admin:${slug}:site`);
  const entities = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.listEntityTypes(slug, s), [slug]), `admin:${slug}:entities`);
  const components = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.listComponents(slug, s), [slug]), `admin:${slug}:components`);
  const docEditor = usePreviewEdit(slug, docs.reload);
  const entity = entities.data?.items.find((e) => e.uid === entityUid);
  const entityFields = entity?.fields ?? [];
  const template = ((cards.data?.items ?? []) as CmsCardTemplate[]).find((c) => c.entityUid === entityUid);
  const templatesByUid = new Map(((cards.data?.items ?? []) as CmsCardTemplate[]).map((c) => [c.uid, c]));

  return (
    <ScrollView style={[styles.screen, { backgroundColor: theme.background }]} contentContainerStyle={[styles.container, { paddingTop: Platform.OS === 'web' ? 24 : insets.top + Spacing.two, paddingBottom: insets.bottom + BottomTabInset + Spacing.four }]}>
      <View style={styles.inner}>
        <View style={local.header}>
          <ThemedText type="subtitle" style={styles.heading}>Contenus : {entity?.displayName ?? entityUid}</ThemedText>
          {entity ? (
            <Pressable accessibilityRole="button" onPress={() => setCreating((v) => !v)} {...agentProps('toggle-create-doc', entityUid)} style={[local.addBtn, { backgroundColor: theme.accent }]}>
              <ThemedText style={local.addTxt}>{creating ? 'Fermer' : '+ Nouvelle fiche'}</ThemedText>
            </Pressable>
          ) : null}
        </View>
        {creating && entity ? <DocCreateBubble siteSlug={slug} entity={entity} onCreated={() => { setCreating(false); docs.reload(); }} onClose={() => setCreating(false)} /> : null}
        <DisplayModePicker mode={mode} onChange={setMode} />
        <LivePreviewPane siteSlug={slug} onEdit={docEditor.onEdit} />
        <ContentDocGrid docs={docs} mode={mode} template={template} templatesByUid={templatesByUid} slug={slug} theme={theme} onOpenDoc={(doc) => docEditor.open(doc, '')} />
        {docEditor.editing ? (
          <DocEditorOverlay siteSlug={slug} entityUid={entityUid} doc={docEditor.editing.doc} site={site.data ?? null} blocksField={entityFields.find((f) => f.fieldType === 'blocks')} components={components.data?.items ?? []} richtextField={entityFields.find((f) => f.fieldType === 'richtext')} onSaved={docEditor.handleSaved} onClose={docEditor.close} />
        ) : null}
      </View>
    </ScrollView>
  );
}

const local = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: Spacing.two },
  addBtn: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' },
  addTxt: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
