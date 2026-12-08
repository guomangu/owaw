import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsAdmin } from '@/cms/api/cms-admin-client';
import { cmsContent } from '@/cms/api/cms-content-client';
import { DisplayModePicker, type StudioDisplayMode } from '@/cms/studio/display-mode-picker';
import { DocCreateBubble } from '@/cms/studio/doc-create-bubble';
import { DocEditorOverlay } from '@/cms/studio/doc-editor-overlay';
import { LivePreviewPane } from '@/cms/studio/live-preview-pane';
import { usePreviewEdit } from '@/cms/studio/use-preview-edit';
import { agentProps } from '@/lib/agent-props';
import { ScreenShell } from '@/cms/studio/screen-shell';
import { ChoiceRow } from '@/cms/studio/choice-row';
import { ContentTableView } from '@/cms/studio/content-table-view';
import { ElementSelectorModal } from '@/cms/studio/element-selector-modal';
import { IndexSourcesPanel } from '@/cms/studio/index-sources-panel';
import { useCmsRealtime } from '@/cms/hooks/use-cms-realtime';

/** Atelier Contenus : création de fiches + cartes + édition inline (verrou, workflow, révisions, i18n). */
export default function ContentScreen() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ siteSlug: string; entityUid: string }>();
  const slug = useStudioSiteSlug();
  const router = useRouter();
  const entityUid = String(params.entityUid);
  const [mode, setMode] = useState<StudioDisplayMode>('grid');
  const [creating, setCreating] = useState(false);
  const [selector,setSelector]=useState(false);

  const entities = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.listEntityTypes(slug, s), [slug]), `admin:${slug}:entities`);
  const entity = entities.data?.items.find((e) => e.uid === entityUid);
  const docs = useCmsQuery(useCallback((s: AbortSignal) => entity?.kind === 'single'
    ? cmsContent.getSingle(slug, entityUid, s).then((doc) => ({ items: [doc], total: 1, limit: 1, offset: 0 })).catch(() => ({ items: [], total: 0, limit: 1, offset: 0 }))
    : cmsContent.list(slug, entityUid, { status: 'all', limit: 50, populate: ['*'] }, s), [slug, entityUid, entity?.kind]), `cms:${slug}:${entityUid}:${mode}`);
  const site = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.getSite(slug, s), [slug]), `admin:${slug}:site`);
  const live = useCmsRealtime(slug, useCallback((event) => { if (!event.entityUid || event.entityUid === entityUid) docs.reload(); }, [docs.reload, entityUid]));
  const docEditor = usePreviewEdit(slug, docs.reload);
  const entityFields = entity?.fields ?? [];
  const openedSingle = useRef<string | null>(null);
  const openDocument = docEditor.open;
  useEffect(() => { const doc = docs.data?.items[0]; if (entity?.kind === 'single' && doc && openedSingle.current !== doc.id) { openedSingle.current = doc.id; openDocument(doc, ''); } }, [entity?.kind, docs.data?.items, openDocument]);

  return <ScreenShell title={`Contenus : ${entity?.displayName ?? entityUid}`}>
    <View style={{flexDirection:width<760?'column':'row',alignItems:'flex-start',gap:12}}><IndexSourcesPanel active={entityUid} sources={(entities.data?.items??[]).map(item=>({uid:item.uid,label:item.displayName,kind:(item.kind==='single'?'single':(['channel','structure','custom'].includes((item as unknown as {kind:string}).kind)?(item as unknown as {kind:'channel'|'structure'|'custom'}).kind:'channel'))}))} onSelect={uid=>router.push(`/studio/${slug}/content/${uid}` as never)}/><View style={{flex:1,minWidth:0,gap:12}}>
        <ThemedText accessibilityLabel="Realtime live sync">● {live ? 'SSE live sync connecté' : 'SSE reconnexion…'}</ThemedText>
        <ChoiceRow options={(entities.data?.items ?? []).map((item) => `${item.kind === 'single' ? 'Fiche unique' : 'Collection'} · ${item.displayName}`)} selected={`${entity?.kind === 'single' ? 'Fiche unique' : 'Collection'} · ${entity?.displayName ?? entityUid}`} onSelect={(label) => { const selected = entities.data?.items.find((item) => `${item.kind === 'single' ? 'Fiche unique' : 'Collection'} · ${item.displayName}` === label); if (selected) router.push(`/studio/${slug}/content/${selected.uid}`); }} />
        <View style={local.header}><Pressable onPress={()=>setSelector(true)}><ThemedText>Choisir un élément</ThemedText></Pressable><ElementSelectorModal visible={selector} elements={(docs.data?.items??[]).map(doc=>({id:doc.id,label:doc.slug??doc.id}))} onClose={()=>setSelector(false)} onSelect={id=>{const doc=docs.data?.items.find(d=>d.id===id);if(doc)docEditor.open(doc,'')}} />
          
          {entity && entity.kind !== 'single' ? (
            <Pressable accessibilityRole="button" onPress={() => setCreating((v) => !v)} {...agentProps('toggle-create-doc', entityUid)} style={StyleSheet.flatten([local.addBtn, { backgroundColor: theme.accent }])}>
              <ThemedText style={local.addTxt}>{creating ? 'Fermer' : '+ Nouvelle fiche'}</ThemedText>
            </Pressable>
          ) : null}
        </View>
        {creating && entity ? <DocCreateBubble siteSlug={slug} entity={entity} onCreated={() => { setCreating(false); docs.reload(); }} onClose={() => setCreating(false)} /> : null}
        {entity?.kind === 'single' ? (docs.data?.items[0] ? null : <Pressable onPress={() => void cmsContent.putSingle(slug, entityUid, { data: {} }).then(docs.reload)}><ThemedText>Créer et modifier la fiche unique</ThemedText></Pressable>) : <><DisplayModePicker mode={mode} onChange={setMode} /><LivePreviewPane siteSlug={slug} onEdit={docEditor.onEdit} /><ContentTableView siteSlug={slug} entityUid={entityUid} documents={docs.data?.items ?? []} fields={entityFields} site={site.data ?? null} onOpen={(doc) => docEditor.open(doc, '')} onReload={docs.reload} /></>}
        {docEditor.editing ? (
          <DocEditorOverlay siteSlug={slug} entityUid={entityUid} doc={docEditor.editing.doc} site={site.data ?? null} fields={entityFields} focusField={docEditor.editing.field} onSaved={docEditor.handleSaved} onClose={docEditor.close} />
        ) : null}
      
    </View></View>
  </ScreenShell>;
}

const local = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: Spacing.two },
  addBtn: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' },
  addTxt: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
