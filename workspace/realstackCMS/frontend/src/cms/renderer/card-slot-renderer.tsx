import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CardSlotBinding, CmsDocument, FieldSlotBinding } from '../types';
import { FieldWidget, formatValue } from './field-widget';
import { MediaGeoWidget } from './media-geo-widget';
import { formatRsSource } from './visual-edit';

const SYSTEM_VALUES: Record<string, (doc: CmsDocument) => unknown> = {
  id: (d) => d.id,
  slug: (d) => d.slug,
  status: (d) => d.status,
  createdAt: (d) => d.createdAt,
  updatedAt: (d) => d.updatedAt,
};

/** Rend les bindings d'un slot de carte, dans l'ordre d\u00e9clar\u00e9. */
export function CardSlotRenderer({ slot, bindings, doc }: { slot: string; bindings: CardSlotBinding[]; doc: CmsDocument }) {
  const theme = useTheme();
  const router = useRouter();
  return (
    <View style={styles.slot}>
      {bindings.map((binding) => {
        if (binding.kind === 'action') {
          const target = binding.targetPathTemplate?.replace('{{slug}}', doc.slug ?? doc.id) ?? '#';
          return (
            <Pressable
              key={binding.id}
              accessibilityRole="button"
              onPress={() => router.push(target)}
              style={[styles.action, { backgroundColor: theme.accent, borderRadius: Radius.pill }]}>
              <ThemedText style={styles.actionText}>{binding.label ?? 'Ouvrir'}</ThemedText>
            </Pressable>
          );
        }
        if (binding.kind === 'computed') {
          const value = doc.computed?.[binding.expression] ?? null;
          return <FieldWidget key={binding.id} binding={binding as unknown as FieldSlotBinding} value={value} />;
        }
        if (binding.kind !== 'field' || !binding.path) return null;
        const value = SYSTEM_VALUES[binding.path]?.(doc) ?? doc.data[binding.path];
        if (binding.widget === 'mini_map' || binding.widget === 'tag_location') {
          return <MediaGeoWidget key={binding.id} value={value} widget={binding.widget} />;
        }
        const rsSource = formatRsSource({ entityUid: doc.entityUid, docId: doc.id, field: binding.path, locale: doc.locale });
        return <FieldWidget key={binding.id} binding={binding} value={value} rsSource={rsSource} />;
      })}
    </View>
  );
}

export { formatValue };

const styles = StyleSheet.create({
  slot: { gap: Spacing.two },
  action: {
    minHeight: 48,
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  actionText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
