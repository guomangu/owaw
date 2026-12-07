import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AsyncSection } from '@/components/async-section';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cmsAi } from '../api/cms-ai-client';
import { useCmsQuery } from '../hooks/use-cms-query';
import { SnapshotDiffPreview } from './snapshot-diff-preview';

type SnapshotRow = { id: string; label: string; source: string; createdAt: string };

/** Liste des snapshots de configuration : export JSON et rollback derrière confirmation explicite. */
export function SnapshotList({ siteSlug, onMessage }: { siteSlug: string; onMessage: (message: string) => void }) {
  const theme = useTheme();
  const [confirmRollback, setConfirmRollback] = useState<string | null>(null);
  const fetchSnaps = useCallback((signal: AbortSignal) => cmsAi.listSnapshots(siteSlug, signal), [siteSlug]);
  const snaps = useCmsQuery(fetchSnaps, `ai:${siteSlug}:snapshots`);

  const doRollback = async (snapshotId: string) => {
    try {
      await cmsAi.rollback(snapshotId);
      onMessage('Rollback effectué.');
      snaps.reload();
    } catch (err) {
      onMessage(err instanceof Error ? err.message : 'Rollback impossible.');
    } finally {
      setConfirmRollback(null);
    }
  };

  return (
    <AsyncSection
      loading={snaps.loading}
      error={snaps.error}
      isEmpty={!snaps.data || snaps.data.items.length === 0}
      loadingLabel="Chargement des snapshots…"
      emptyTitle="Aucun snapshot"
      emptyDescription="Appliquez un blueprint IA pour créer un snapshot de configuration."
      onRetry={snaps.reload}>
      {(snaps.data?.items ?? []).map((snap) => {
        const s = snap as SnapshotRow;
        return (
          <GlassSurface key={s.id} depth={2}>
            <ThemedText type="smallBold">{s.label}</ThemedText>
            <ThemedText style={{ color: theme.textSecondary }}>
              {s.source} — {new Date(s.createdAt).toLocaleString('fr-FR')}
            </ThemedText>
            <SnapshotDiffPreview snapshotId={s.id} />
            <View style={styles.row}>
              <Pressable
                accessibilityRole="button"
                onPress={() => void cmsAi.exportSite(siteSlug).then((b) => onMessage(JSON.stringify(b).slice(0, 200) + '…'))}
                style={[styles.choice, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText>Exporter JSON</ThemedText>
              </Pressable>
              {confirmRollback === s.id ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void doRollback(s.id)}
                  style={[styles.choice, { backgroundColor: theme.dangerSoft }]}>
                  <ThemedText style={{ color: theme.danger }}>Confirmer le rollback ?</ThemedText>
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setConfirmRollback(s.id)}
                  style={[styles.choice, { backgroundColor: theme.backgroundElement }]}>
                  <ThemedText>Restaurer (rollback)</ThemedText>
                </Pressable>
              )}
            </View>
          </GlassSurface>
        );
      })}
    </AsyncSection>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.two },
  choice: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' },
});
