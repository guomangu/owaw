import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cmsCollab, type DocumentLock } from '@/cms/api/cms-collaboration-client';

const HEARTBEAT_MS = 20_000;
const TTL_SEC = 30;

/** Bandeau de verrou souple : acquire au montage, heartbeat 20 s, release au démontage. */
export function LockBanner({ siteSlug, entityUid, docId, label }: { siteSlug: string; entityUid: string; docId: string; label: string }) {
  const theme = useTheme();
  const [lock, setLock] = useState<DocumentLock | null>(null);
  const [heldByOther, setHeldByOther] = useState(false);

  useEffect(() => {
    let alive = true;
    cmsCollab
      .acquireLock(siteSlug, entityUid, docId, TTL_SEC)
      .then((l) => alive && setLock(l))
      .catch(() => alive && setHeldByOther(true));
    const hb = setInterval(() => {
      cmsCollab.heartbeatLock(siteSlug, entityUid, docId, TTL_SEC).catch(() => alive && setHeldByOther(true));
    }, HEARTBEAT_MS);
    return () => {
      alive = false;
      clearInterval(hb);
      void cmsCollab.releaseLock(siteSlug, entityUid, docId).catch(() => undefined);
    };
  }, [siteSlug, entityUid, docId]);

  if (!lock && !heldByOther) return null;
  return (
    <View style={[styles.banner, { backgroundColor: heldByOther ? theme.accent : theme.backgroundSelected }]}>
      <ThemedText style={styles.text}>
        {heldByOther ? `🔒 Verrouillé par un autre éditeur — ${label}` : `🔓 Verrou actif (${TTL_SEC} s) — ${label}`}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { minHeight: 40, borderRadius: 12, justifyContent: 'center', paddingHorizontal: Spacing.three },
  text: { fontSize: 14, color: '#ffffff' },
});
