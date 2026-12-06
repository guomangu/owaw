import { StyleSheet, View } from 'react-native';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface GeoValue {
  lat: number;
  lng: number;
  label?: string;
}

/** Widget g\u00e9o : tag de localisation et mini-carte textuelle (pas de carte externe). */
export function MediaGeoWidget({ value, widget }: { value: unknown; widget: string }) {
  const theme = useTheme();
  const geo = value as GeoValue | null;
  if (!geo || typeof geo.lat !== 'number' || typeof geo.lng !== 'number') return null;
  if (widget === 'mini_map') {
    return (
      <GlassSurface depth={3} style={styles.mapBox}>
        <ThemedText style={styles.mapPin}>📍</ThemedText>
        <View>
          <ThemedText style={styles.mapLabel}>{geo.label ?? 'Lieu'}</ThemedText>
          <ThemedText style={[styles.coords, { color: theme.textSecondary }]}>
            {geo.lat.toFixed(5)}, {geo.lng.toFixed(5)}
          </ThemedText>
        </View>
      </GlassSurface>
    );
  }
  return (
    <View style={[styles.tag, { backgroundColor: theme.backgroundElement, borderRadius: Radius.tag }]}>
      <ThemedText>📍</ThemedText>
      <ThemedText style={styles.tagText}>{geo.label ?? `${geo.lat.toFixed(4)}, ${geo.lng.toFixed(4)}`}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two + Spacing.half,
    paddingVertical: Spacing.one + Spacing.half,
    minHeight: 48,
  },
  tagText: { fontSize: 17 },
  mapBox: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.two },
  mapPin: { fontSize: 22 },
  mapLabel: { fontSize: 17, fontWeight: '600' },
  coords: { fontSize: 15, fontVariant: ['tabular-nums'] as never },
});
