import { useCallback, useState } from 'react';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { Alert, Platform, View } from 'react-native';
import { AsyncSection } from '@/components/async-section';
import { ScreenShell } from '@/cms/studio/screen-shell';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsAdmin } from '@/cms/api/cms-admin-client';
import { confirmAction } from '@/cms/studio/confirm-action';
import { EntityCardEditor } from '@/cms/studio/entity-card-editor';
import { EntityCreateBubble } from '@/cms/studio/entity-create-bubble';
import { FieldLayoutTab } from '@/cms/studio/field-layout-tab';import { cmsCraft } from '@/cms/api/cms-craft-client';
import type { LayoutField } from '@/cms/studio/field-layout-designer';
import { FieldAddBubble } from '@/cms/studio/field-add-bubble';
import { FieldLayoutUiElements } from '@/cms/studio/field-layout-ui-elements';
import { FieldConfigPanel } from '@/cms/studio/field-config-panel';
import { EntitySettingsBubble } from '@/cms/studio/entity-settings-bubble';
import { EntityFoldersPanel } from '@/cms/studio/entity-folders-panel';
import type { CmsEntityType, CmsField } from '@/cms/types';

const layoutOf = (field: CmsField): LayoutField => {
  const config = field.uiHints?.__craft as { tabName?: string | null; widthPct?: number } | undefined;
  const width = config?.widthPct;
  return { name: field.name, tabName: config?.tabName ?? 'Contenu', widthPct: width === 25 || width === 50 || width === 75 || width === 100 ? width : 100 };
};

/** Atelier 1 — Entités, champs & liens (cartes L2 + bulles progressives, <= 95 lignes). */
export default function EntitiesScreen() {
  const slug = useStudioSiteSlug();
  const [addingFor, setAddingFor] = useState<string | null>(null);
  const [editingField, setEditingField] = useState<{ entity: CmsEntityType; field: CmsField } | null>(null);
  const [settingsFor, setSettingsFor] = useState<CmsEntityType | null>(null);
  const [filter, setFilter] = useState({ query: '', group: 'Tous' });
  const { data, loading, error, reload } = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.listEntityTypes(slug, s), [slug]), `admin:${slug}:entities`);

  const renameEntity = (entity: CmsEntityType) => {
    if (Platform.OS === 'web') {
      const name = window.prompt('Nouveau nom affiché', entity.displayName);
      if (name?.trim() && name.trim() !== entity.displayName) {
        void cmsAdmin.patchEntityType(slug, entity.uid, { displayName: name.trim() }).then(reload);
      }
      return;
    }
    Alert.prompt?.('Renommer', 'Nouveau nom affiché', (name) => {
      if (name?.trim()) void cmsAdmin.patchEntityType(slug, entity.uid, { displayName: name.trim() }).then(reload);
    }, 'plain-text', entity.displayName);
  };

  const removeEntity = (entity: CmsEntityType) =>
    confirmAction('Supprimer le type de fiche', `Supprimer le type de fiche « ${entity.displayName} » et ses champs ?`, () => {
      void cmsAdmin.deleteEntityType(slug, entity.uid).then(reload);
    });

  const removeField = (entity: CmsEntityType, fieldName: string) =>
    confirmAction('Supprimer le champ', `Supprimer le champ « ${fieldName} » de « ${entity.displayName} » ?`, () => {
      void cmsAdmin.deleteField(slug, entity.uid, fieldName).then(reload);
    });

  return <ScreenShell title={`Types de fiches de /${slug}`}>
    <EntityFoldersPanel siteSlug={slug} entities={data?.items ?? []} onFilter={(query, group) => setFilter({ query, group })} onChanged={reload} />
    <AsyncSection loading={loading} error={error} isEmpty={!data || data.items.length === 0} loadingLabel="Chargement des types de fiches…" emptyTitle="Aucun type de fiche" emptyDescription="Créez votre premier type de fiche ci-dessous." onRetry={reload}>
      {(data?.items ?? []).filter((entity) => entity.displayName.toLowerCase().includes(filter.query.toLowerCase()) && (filter.group === 'Tous' || entity.groupId === filter.group)).map((entity: CmsEntityType) => <View key={entity.uid}>
        <EntityCardEditor siteSlug={slug} entity={entity} onAddField={() => setAddingFor(entity.uid)} onRename={renameEntity} onDelete={removeEntity} onDeleteField={(fieldName) => removeField(entity, fieldName)} onEditField={(field) => setEditingField({ entity, field })} onSettings={() => setSettingsFor(entity)} onMoveField={(fieldName, offset) => { const index = entity.fields.findIndex((field) => field.name === fieldName); const next = index + offset; if (next >= 0 && next < entity.fields.length) void Promise.all([cmsAdmin.patchField(slug, entity.uid, entity.fields[index].name, { position: next }), cmsAdmin.patchField(slug, entity.uid, entity.fields[next].name, { position: index })]).then(reload); }} />
        {addingFor === entity.uid ? <FieldAddBubble siteSlug={slug} entity={entity} entities={data?.items ?? []} onDone={reload} onClose={() => setAddingFor(null)} /> : null}
        {editingField?.entity.uid === entity.uid ? <FieldConfigPanel field={editingField.field} fields={entity.fields.map((field) => field.name)} onCancel={() => setEditingField(null)} onSave={async (field) => { await cmsAdmin.patchField(slug, entity.uid, field.name, field as unknown as Record<string, unknown>); setEditingField(null); reload(); }} /> : null}
        {settingsFor?.uid === entity.uid ? <EntitySettingsBubble siteSlug={slug} entity={entity} onClose={() => setSettingsFor(null)} onSave={async (body) => { await cmsAdmin.patchEntityType(slug, entity.uid, body); setSettingsFor(null); reload(); }} /> : null}
      </View>)}
    </AsyncSection>
    <EntityCreateBubble siteSlug={slug} onCreated={reload} />
    {data?.items[0] ? <><FieldLayoutTab key={data.items[0].uid} fields={data.items[0].fields.map(layoutOf)} onChange={fields=>void cmsCraft.layout(slug,data.items[0].uid,{fields}).catch(()=>undefined)}/><FieldLayoutUiElements onAdd={(element,text)=>void cmsCraft.layout(slug,data.items[0].uid,{fields:data.items[0].fields.map(layoutOf),uiElements:[{element,text}]}).catch(()=>undefined)}/></> : null}
  </ScreenShell>;
}

