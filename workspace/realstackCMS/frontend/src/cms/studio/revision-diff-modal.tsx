import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { cmsCollab, type FieldDiff, type Revision } from '@/cms/api/cms-collaboration-client';
import { ChoiceRow } from './choice-row';
import { styles } from './revision-diff-modal-styles';

/** Modale d'historique : liste des révisions, diff champ par champ revA→revB, restauration. */
export function RevisionDiffModal({
  visible,
  siteSlug,
  entityUid,
  docId,
  onClose,
  onRestored,
}: {
  visible: boolean;
  siteSlug: string;
  entityUid: string;
  docId: string;
  onClose: () => void;
  onRestored?: () => void;
}) {
  const theme = useTheme();
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [revA, setRevA] = useState('');
  const [revB, setRevB] = useState('');
  const [fields, setFields] = useState<FieldDiff[] | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!visible) return;
    let alive = true;
    cmsCollab
      .listRevisions(siteSlug, entityUid, docId)
      .then(({ items }) => {
        if (alive) setRevisions(items);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [visible, siteSlug, entityUid, docId]);
  const versions = revisions.map((r) => String(r.version));
  const effA = revA || versions[1] || '';
  const effB = revB || versions[0] || '';

  useEffect(() => {
    if (!effA || !effB) return;
    void cmsCollab
      .diffRevisions(siteSlug, entityUid, docId, Number(effA), Number(effB))
      .then((d) => setFields(d.fields))
      .catch(() => setFields(null));
  }, [effA, effB, siteSlug, entityUid, docId]);

  const restore = async () => {
    setBusy(true);
    try {
      await cmsCollab.restoreRevision(siteSlug, entityUid, docId, Number(effA));
      onRestored?.();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const changed = (fields ?? []).filter((f) => f.changed);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <GlassSurface depth={1} style={styles.modal}>
          <ThemedText type="subtitle" style={styles.title}>Révisions</ThemedText>
          <ThemedText style={styles.label}>De (restaurable)</ThemedText>
          <ChoiceRow options={versions} selected={revA} onSelect={setRevA} />
          <ThemedText style={styles.label}>Vers</ThemedText>
          <ChoiceRow options={versions} selected={revB} onSelect={setRevB} />
          <ScrollView style={styles.diff}>
            {changed.length === 0 ? <ThemedText>Aucun champ modifié.</ThemedText> : null}
            {changed.map((f) => (
              <ThemedText key={f.field} style={styles.field}>
                {f.field} : {JSON.stringify(f.revA)} → {JSON.stringify(f.revB)}
              </ThemedText>
            ))}
          </ScrollView>
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" disabled={busy || !effA} onPress={() => void restore()} style={[styles.button, { backgroundColor: theme.accent }]}>
              <ThemedText style={styles.buttonText}>Restaurer v{effA || '?'}</ThemedText>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={onClose} style={[styles.button, styles.close, { borderColor: theme.glassBorder }]}>
              <ThemedText style={{ color: theme.text }}>Fermer</ThemedText>
            </Pressable>
          </View>
        </GlassSurface>
      </View>
    </Modal>
  );
}
