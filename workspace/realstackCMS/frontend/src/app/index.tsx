import { Link } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { agentProps } from '@/lib/agent-props';
import { fetchHealth, type HealthResponse } from '@/lib/api';

export default function HomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetchHealth(controller.signal)
      .then(setHealth)
      .catch(() => setHealth(null))
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  return (
    <ScrollView
      accessibilityLabel="Accueil"
      style={[styles.screen, { backgroundColor: theme.background }]} 
      contentContainerStyle={[
        styles.container,
        {
          paddingTop: Platform.OS === 'web' ? 88 : insets.top + Spacing.three,
          paddingBottom: insets.bottom + BottomTabInset + Spacing.four,
        },
      ]}>
      <View role={'main' as never} style={styles.inner}>
        <Head><title>Accueil — RealStackCMS</title></Head>
        <View style={styles.headerRow}>
          <ThemedText accessibilityRole="header" aria-level={1} type="subtitle" style={styles.heading}>RealStackCMS</ThemedText>
        </View>
        <GlassSurface>
          <ThemedText type="smallBold" style={styles.cardTitle}>État du système</ThemedText>
          <ThemedText style={styles.bodyText}>
            {health
              ? `API : ${health.status === 'ok' ? 'opérationnelle' : 'dégradée'} • Base : ${health.checks.database} • Redis : ${health.checks.redis}`
              : loading ? 'Vérification des services…' : 'Statut indisponible'}
          </ThemedText>
        </GlassSurface>
        <GlassSurface>
          <ThemedText type="smallBold" style={styles.cardTitle}>Studio</ThemedText>
          <ThemedText style={styles.bodyText}>
            Gérez sites multi-domaines, contenus, médias, équipe et IA depuis le Studio.
          </ThemedText>
          {/* Piège #28 : asChild (radix Slot) + style tableau = crash web prod (CSSStyleDeclaration indexé) → toujours flatten. */}
          <Link href="/studio" asChild>
            <Pressable
              accessibilityRole="button"
              {...agentProps('open-studio', 'home')}
              style={StyleSheet.flatten([styles.tagButton, { backgroundColor: theme.accent }])}>
              <ThemedText style={styles.tagText}>Ouvrir le Studio</ThemedText>
            </Pressable>
          </Link>
        </GlassSurface>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { alignItems: 'center', paddingHorizontal: Spacing.three },
  inner: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.three },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.two },
  heading: { fontSize: 26, lineHeight: 34, flexShrink: 1 },
  cardTitle: { fontSize: 18, lineHeight: 24 },
  bodyText: { fontSize: 17, lineHeight: 25, marginBottom: Spacing.two },
  tagButton: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center', alignItems: 'center', alignSelf: 'flex-start' },
  tagText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
