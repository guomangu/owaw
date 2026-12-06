import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface BreadcrumbSection {
  id: string;
  label: string;
}

/** Fil d'Ariane translucide avec ScrollSpy (IntersectionObserver sur Web, scroll-margin-top 84px). */
export function BreadcrumbScrollSpy({ sections }: { sections: BreadcrumbSection[] }) {
  const theme = useTheme();
  const [active, setActive] = useState<string>(sections[0]?.id ?? '');

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: '-84px 0px -60% 0px' }
    );
    for (const section of sections) {
      const el = document.getElementById(section.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [sections]);

  if (sections.length === 0) return null;
  return (
    <View style={[styles.bar, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {sections.map((section, index) => (
          <Pressable
            key={section.id}
            accessibilityRole="button"
            onPress={() => {
              if (Platform.OS === 'web') {
                document.getElementById(section.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }
            }}
            style={[styles.segment, active === section.id && { backgroundColor: theme.backgroundSelected }]}>
            <ThemedText style={[styles.label, active === section.id && styles.labelActive]}>
              {index > 0 ? '› ' : ''}
              {section.label}
            </ThemedText>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingVertical: Spacing.one,
    ...(Platform.OS === 'web' ? { backdropFilter: 'blur(12px)' } : {}),
  },
  row: { flexDirection: 'row', gap: Spacing.one, paddingHorizontal: Spacing.two },
  segment: { minHeight: 48, paddingHorizontal: Spacing.two + Spacing.half, borderRadius: Radius.pill, justifyContent: 'center' },
  label: { fontSize: 15 },
  labelActive: { fontWeight: '700' },
});
