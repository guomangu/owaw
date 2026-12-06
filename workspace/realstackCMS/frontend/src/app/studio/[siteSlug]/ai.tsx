import { useCallback, useState } from 'react';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsAi } from '@/cms/api/cms-ai-client';
import { SnapshotList } from '@/cms/studio/snapshot-list';
import { TokenCreatePanel } from '@/cms/studio/token-create-panel';

/** Atelier 5 — Console IA : capacités, tokens scopés, snapshots (rollback confirmé). */
export default function AiScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const slug = useStudioSiteSlug();
  const [msg, setMsg] = useState<string | null>(null);
  const fetchCaps = useCallback((signal: AbortSignal) => cmsAi.capabilities(slug, signal), [slug]);
  const caps = useCmsQuery(fetchCaps, `ai:${slug}:capabilities`);

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.background }]}
      contentContainerStyle={[
        styles.container,
        { paddingTop: Platform.OS === 'web' ? 24 : insets.top + Spacing.two, paddingBottom: insets.bottom + BottomTabInset + Spacing.four },
      ]}>
      <View style={styles.inner}>
        <ThemedText type="subtitle" style={styles.heading}>
          Console IA — /{slug}
        </ThemedText>
        {caps.data ? (
          <GlassSurface depth={2}>
            <ThemedText type="smallBold">Capacités (protocole {caps.data.protocolVersion})</ThemedText>
            <ThemedText style={{ color: theme.textSecondary }}>
              {caps.data.fieldTypes.length} types de champs • profondeur max {caps.data.maxVisualCardDepth} •{' '}
              {caps.data.displayModes.length} modes d&apos;affichage
            </ThemedText>
          </GlassSurface>
        ) : null}
        <TokenCreatePanel onError={setMsg} />
        <SnapshotList siteSlug={slug} onMessage={setMsg} />
        {msg ? <ThemedText style={{ color: theme.textSecondary }}>{msg}</ThemedText> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { alignItems: 'center', paddingHorizontal: Spacing.three },
  inner: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.three },
  heading: { fontSize: 24, lineHeight: 32 },
});
