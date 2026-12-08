import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { LockBanner } from './lock-banner';
import { RevisionDiffModal } from './revision-diff-modal';
import { TranslatePanel } from './translate-panel';
import { WorkflowBar } from './workflow-bar';
import { DocEditForm } from './doc-edit-form';
import type { CmsDocument, CmsField, CmsSite } from '../types';
export function DocEditorOverlay({ siteSlug, entityUid, doc, site, fields = [], focusField, onSaved, onClose }: { siteSlug: string; entityUid: string; doc: CmsDocument; site: CmsSite | null; fields?: CmsField[]; focusField?: string; onSaved: () => void; onClose: () => void }) {
  const [revisions, setRevisions] = useState(false); const [translate, setTranslate] = useState(false);
  return <View style={{ gap: 12 }}>
    <LockBanner siteSlug={siteSlug} entityUid={entityUid} docId={doc.id} label={doc.slug ?? doc.id.slice(0, 8)} />
    <WorkflowBar siteSlug={siteSlug} entityUid={entityUid} docId={doc.id} status={doc.status} onChanged={onSaved} />
    <DocEditForm siteSlug={siteSlug} entityUid={entityUid} doc={doc} fields={fields} focusField={focusField} onSaved={onSaved} onClose={onClose} />
    <RevisionDiffModal visible={revisions} siteSlug={siteSlug} entityUid={entityUid} docId={doc.id} onClose={() => setRevisions(false)} onRestored={onSaved} />
    <View style={{ flexDirection: 'row', gap: 12 }}><Pressable onPress={() => setRevisions(true)}><ThemedText>Historique / diff</ThemedText></Pressable><Pressable onPress={() => setTranslate(!translate)}><ThemedText>Traduire</ThemedText></Pressable></View>
    {translate ? <TranslatePanel siteSlug={siteSlug} entityUid={entityUid} doc={doc} locales={site?.locales ?? [site?.defaultLocale ?? 'fr']} /> : null}
  </View>;
}
