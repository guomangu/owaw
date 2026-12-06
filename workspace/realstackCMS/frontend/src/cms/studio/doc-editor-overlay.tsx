import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { InlineDocBubble } from '@/cms/studio/inline-doc-bubble';
import { LockBanner } from '@/cms/studio/lock-banner';
import { RevisionDiffModal } from '@/cms/studio/revision-diff-modal';
import { TranslatePanel } from '@/cms/studio/translate-panel';
import { WorkflowBar } from '@/cms/studio/workflow-bar';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { CmsComponent, CmsDocument, CmsField, CmsSite } from '@/cms/types';
import { BlocksEditor } from '@/cms/studio/blocks-editor';
import { RichtextEditor } from '@/cms/studio/richtext-editor';
import { cmsContent } from '../api/cms-content-client';
import type { Block } from '@/cms/studio/blocks-model';

/** Surcouche d'édition d'un document : verrou, workflow, historique/diff, traduction, formulaire inline. */
export function DocEditorOverlay({
  siteSlug,
  entityUid,
  doc,
  site,
  blocksField,
  components,
  richtextField,
  onSaved,
  onClose,
}: {
  siteSlug: string;
  entityUid: string;
  doc: CmsDocument;
  site: CmsSite | null;
  blocksField?: CmsField;
  components?: CmsComponent[];
  richtextField?: CmsField;
  onSaved: () => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const [showRevisions, setShowRevisions] = useState(false);
  const [showTranslate, setShowTranslate] = useState(false);
  const label = doc.slug ?? doc.id.slice(0, 8);

  return (
    <>
      <LockBanner siteSlug={siteSlug} entityUid={entityUid} docId={doc.id} label={label} />
      <WorkflowBar siteSlug={siteSlug} entityUid={entityUid} docId={doc.id} status={doc.status} onChanged={onSaved} />
      <View style={{ flexDirection: 'row', gap: Spacing.two }}>
        <Pressable accessibilityRole="button" onPress={() => setShowRevisions(true)} style={[{ minHeight: 40, paddingHorizontal: Spacing.three, borderRadius: 9999, borderWidth: 1, justifyContent: 'center' }, { borderColor: theme.glassBorder }]}>
          <ThemedText style={{ color: theme.text }}>Historique / diff</ThemedText>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => setShowTranslate(true)} style={[{ minHeight: 40, paddingHorizontal: Spacing.three, borderRadius: 9999, borderWidth: 1, justifyContent: 'center' }, { borderColor: theme.glassBorder }]}>
          <ThemedText style={{ color: theme.text }}>Traduire</ThemedText>
        </Pressable>
      </View>
      {showTranslate ? (
        <TranslatePanel siteSlug={siteSlug} entityUid={entityUid} doc={doc} locales={site?.locales ?? [site?.defaultLocale ?? 'fr']} />
      ) : null}
      {blocksField ? (
        <BlocksEditor
          components={components ?? []}
          value={Array.isArray(doc.data[blocksField.name]) ? (doc.data[blocksField.name] as Block[]) : []}
          onChange={(blocks) =>
            void cmsContent
              .update(siteSlug, entityUid, doc.id, { data: { [blocksField.name]: blocks } }, undefined, `doc-${doc.id}-${blocksField.name}-${Date.now()}`)
              .then(onSaved)
          }
        />
      ) : null}
      {richtextField ? (
        <RichtextEditor
          value={doc.data[richtextField.name]}
          onChange={(ast) =>
            void cmsContent
              .update(siteSlug, entityUid, doc.id, { data: { [richtextField.name]: ast } }, undefined, `doc-${doc.id}-${richtextField.name}-${Date.now()}`)
              .then(onSaved)
          }
        />
      ) : null}
      <InlineDocBubble siteSlug={siteSlug} entityUid={entityUid} doc={doc} onSaved={onSaved} onClose={onClose} />
      <RevisionDiffModal
        visible={showRevisions}
        siteSlug={siteSlug}
        entityUid={entityUid}
        docId={doc.id}
        onClose={() => setShowRevisions(false)}
        onRestored={onSaved}
      />
    </>
  );
}
