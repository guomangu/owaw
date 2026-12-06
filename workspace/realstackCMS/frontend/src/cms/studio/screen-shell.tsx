import type { ReactNode } from 'react';
import Head from 'expo-router/head';
import { useRouter } from 'expo-router';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Enveloppe d'écran Studio : fond `neutral100`, en-tête façon HeaderLayout, contenu centré. */
export function ScreenShell({ title, headTitle, headerRight, breadcrumb, children }: { title: string; headTitle?: string; headerRight?: ReactNode; breadcrumb?: ReactNode; children: ReactNode }) {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.background }]}
      contentContainerStyle={[
        styles.container,
        { paddingTop: Platform.OS === 'web' ? 32 : insets.top + Spacing.two, paddingBottom: insets.bottom + BottomTabInset + Spacing.four },
      ]}>
      <View role={'main' as never} style={styles.inner}>
        <Head><title>{headTitle ?? `${title} — RealStackCMS`}</title></Head>
        {breadcrumb ? <View>{breadcrumb}</View> : null}
        <View style={styles.header}>
          <ThemedText accessibilityRole="header" aria-level={1} type="subtitle" style={[styles.heading, { color: theme.text }]}>{title}</ThemedText>
          {headerRight}
        </View>
        <Pressable accessibilityRole="link" onPress={() => router.push('/studio')}><ThemedText style={{ color: theme.accent }}>← Hub Studio</ThemedText></Pressable>
        <View>{children}</View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { alignItems: 'center', paddingHorizontal: Spacing.four },
  inner: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.three },
  heading: { fontSize: 28, lineHeight: 36, fontWeight: '600' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.two },
});
