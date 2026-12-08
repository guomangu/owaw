import { useCallback, useState } from 'react';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { View, StyleSheet } from 'react-native';
import { StudioBtn } from '@/cms/studio/studio-btn';
import { AsyncSection } from '@/components/async-section';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsAdmin } from '@/cms/api/cms-admin-client';
import { cmsContent } from '@/cms/api/cms-content-client';
import { ChoiceRow } from '@/cms/studio/choice-row';
import { confirmAction } from '@/cms/studio/confirm-action';
import { ScreenShell } from '@/cms/studio/screen-shell';
import { ViewBuilder } from '@/cms/studio/view-builder';
import { viewConfigToState, type ViewBuilderState } from '@/cms/studio/view-query-builder';
import { emitAgentEvent } from '@/lib/agent-props';
import type { CmsDocumentPage, CmsEntityType } from '@/cms/types';
import { styles } from '@/cms/studio/styles/views-styles';
type SavedView = { uid: string; name?: string; entityUid: string; queryConfig: Record<string, unknown>; displayMode?: string; cardTemplateUid?: string };
/** Atelier Vues — « listes intelligentes » : briques visuelles sans code (<= 95 lignes). */
export default function ViewsScreen() {
  const theme = useTheme();
  const slug = useStudioSiteSlug();
  const entities = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.listEntityTypes(slug, s), [slug]), `admin:${slug}:entities`);
  const views = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.listViews(slug, s), [slug]), `admin:${slug}:views`);
  const cards = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.listCards(slug, s), [slug]), `admin:${slug}:cards`);
  const entityList = (entities.data?.items ?? []) as CmsEntityType[];
  const [entityUid, setEntityUid] = useState('');
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editingState, setEditingState] = useState<ViewBuilderState | null>(null);
  const [preview, setPreview] = useState<CmsDocumentPage | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const selected = entityList.find((e) => e.uid === entityUid) ?? null;
  const savedViews = (views.data?.items ?? []) as SavedView[];
  const runPreview = async (config: Record<string, unknown>) => {
    if (!entityUid) return;
    try { const res = await cmsContent.query(slug, entityUid, { ...config, status: 'all' }); setPreview(res); emitAgentEvent('preview-view', 'success', entityUid); }
    catch (error) { setMsg(error instanceof Error ? error.message : 'Aperçu impossible.'); emitAgentEvent('preview-view', 'error', entityUid); }
  };
  const save = async (config: Record<string, unknown>) => {
    if (!entityUid) return;
    const entityCard = ((cards.data?.items ?? []) as { uid: string; entityUid: string }[]).find((c) => c.entityUid === entityUid);
    const previous = editingUid ? savedViews.find((v) => v.uid === editingUid) : undefined;
    try {
      await cmsAdmin.createView(slug, {
        uid: editingUid ?? `view-${Date.now().toString(36)}`,
        name: previous?.name ?? `Liste de ${selected?.displayName ?? entityUid}`,
        entityUid,
        queryConfig: config,
        displayMode: previous?.displayMode ?? 'grid',
        cardTemplateUid: previous?.cardTemplateUid || entityCard?.uid || '',
      });
      setMsg(editingUid ? 'Liste mise à jour.' : 'Liste enregistrée.');
      emitAgentEvent('save-view', 'success', entityUid);
      setEditingUid(null);
      setEditingState(null);
      views.reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Enregistrement impossible.');
      emitAgentEvent('save-view', 'error', entityUid);
    }
  };
  return (
    <ScreenShell title={`Listes intelligentes de /${slug}`}>
      <ThemedText type="smallBold">1. Quoi afficher ?</ThemedText>
      <ThemedText style={StyleSheet.flatten([styles.msg, { color: theme.textSecondary }])}>Choisissez le type de fiche à lister (ex. vos produits, articles…).</ThemedText>
      <ChoiceRow options={entityList.length ? entityList.map((e) => e.displayName) : ['(créez d’abord un type de fiche dans Entités)']} selected={selected?.displayName ?? ''} onSelect={(label) => setEntityUid(entityList.find((e) => e.displayName === label)?.uid ?? '')} />
      {selected ? <ViewBuilder key={editingUid ?? 'new'} entity={selected} initial={editingState} onPreview={(c) => void runPreview(c)} onSave={(c) => void save(c)} /> : null}
      {editingUid ? (
        <StudioBtn onPress={() => { setEditingUid(null); setEditingState(null); }} style={{ minHeight: 44, justifyContent: 'center' }}>
          <ThemedText style={{ color: theme.textSecondary, fontWeight: '600' }}>✕ Annuler la modification</ThemedText>
        </StudioBtn>
      ) : null}
      {msg ? <ThemedText style={styles.msg}>{msg}</ThemedText> : null}
      {preview ? (
        <GlassSurface depth={2} style={styles.panel}>
          <ThemedText type="smallBold">{preview.total} résultat(s)</ThemedText>
          {preview.items.slice(0, 5).map((d) => <ThemedText key={d.id} style={styles.msg}>{d.slug ?? d.id.slice(0, 8)} — {JSON.stringify(d.data).slice(0, 60)}</ThemedText>)}
        </GlassSurface>
      ) : null}
      <AsyncSection loading={views.loading} error={views.error} isEmpty={!views.data || views.data.items.length === 0} loadingLabel="Chargement…" emptyTitle="Aucune liste enregistrée" emptyDescription="Construisez-en une ci-dessus." onRetry={views.reload}>
        {savedViews.map((v) => (
          <GlassSurface key={v.uid} depth={2} style={styles.panel}>
            <ThemedText type="smallBold">{v.name ?? v.uid}</ThemedText>
            <View style={styles.row}>
              <StudioBtn onPress={() => { setEntityUid(v.entityUid); setEditingUid(v.uid); setEditingState(viewConfigToState(v.queryConfig)); setMsg(null); }} style={{ minHeight: 44, justifyContent: 'center' }}>
                <ThemedText style={{ color: theme.accent, fontWeight: '600' }}>Modifier</ThemedText>
              </StudioBtn>
              <StudioBtn onPress={() => confirmAction('Supprimer la liste', `Supprimer la liste « ${v.name ?? v.uid} » ?`, () => void cmsAdmin.deleteView(slug, v.uid).then(views.reload))} style={{ minHeight: 44, justifyContent: 'center' }}>
                <ThemedText style={styles.danger}>Supprimer</ThemedText>
              </StudioBtn>
            </View>
          </GlassSurface>
        ))}
      </AsyncSection>
    </ScreenShell>
  );
}
