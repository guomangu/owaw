import { useEffect, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Enveloppe d'écran Studio : fond `neutral100`, en-tête façon HeaderLayout, contenu centré. */
export function ScreenShell({ title, headTitle, headerRight, breadcrumb, children }: { title: string; headTitle?: string; headerRight?: ReactNode; breadcrumb?: ReactNode; children: ReactNode }) {
  const theme = useTheme();
  useEffect(()=>{if(typeof document!=='undefined')document.title=headTitle??`${title} — RealStackCMS`},[headTitle,title]);
  const {width}=useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <View style={{flex:1}}><ScrollView
      style={[styles.screen, { backgroundColor: theme.background }]}
      contentContainerStyle={[
        styles.container,
        { paddingTop: Platform.OS === 'web' ? (width < 760 ? 56 : 32) : insets.top + Spacing.five + Spacing.three, paddingBottom: insets.bottom + BottomTabInset + Spacing.four },
      ]}>
      <View role={'main' as never} style={styles.inner}>
        {breadcrumb ? <View>{breadcrumb}</View> : null}
        <View style={styles.header}>
          <ThemedText accessibilityRole="header" aria-level={1} type="subtitle" style={[styles.heading, { color: theme.text }]}>{title}</ThemedText>
          {headerRight}
        </View>
        <Pressable accessibilityRole="link" onPress={() => { if (typeof window !== 'undefined') window.location.assign('/studio'); }}><ThemedText style={{ color: theme.accent }}>← Hub Studio</ThemedText></Pressable>
        <View>{children}</View>
      </View>
    </ScrollView></View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { alignItems: 'center', paddingHorizontal: Spacing.four },
  inner: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.three },
  heading: { fontSize: 28, lineHeight: 36, fontWeight: '600' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.two },
});
