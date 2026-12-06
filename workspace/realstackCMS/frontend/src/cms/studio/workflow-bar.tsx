import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cmsCollab } from '@/cms/api/cms-collaboration-client';
import { STATUS_LABELS, transitionsFrom } from './workflow';

/** Barre d'état du workflow : statut courant + transitions autorisées (1 clic). */
export function WorkflowBar({
  siteSlug,
  entityUid,
  docId,
  status,
  onChanged,
}: {
  siteSlug: string;
  entityUid: string;
  docId: string;
  status: string;
  onChanged?: () => void;
}) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const next = transitionsFrom(status);
  if (next.length === 0) return null;

  const doTransition = async (to: string) => {
    setBusy(true);
    try {
      await cmsCollab.transition(siteSlug, entityUid, docId, to);
      onChanged?.();
    } catch {
      onChanged?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.row}>
      <ThemedText type="smallBold" style={styles.status}>
        {STATUS_LABELS[status] ?? status}
      </ThemedText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {next.map((to) => (
          <Pressable
            key={to}
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void doTransition(to)}
            style={[styles.chip, { backgroundColor: theme.accent }, busy && styles.pressed]}>
            <ThemedText style={styles.chipText}>{STATUS_LABELS[to] ?? to}</ThemedText>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, flexWrap: 'wrap' },
  status: { fontSize: 15 },
  chip: { minHeight: 40, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' },
  chipText: { color: '#ffffff', fontSize: 14, fontWeight: '600' },
  pressed: { opacity: 0.78 },
});
