import { Pressable, StyleSheet, View } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CardSlotBinding, CardSlotName, CmsEntityType } from '../types';

export const CARD_SLOTS: { name: CardSlotName; label: string }[] = [
  { name: 'header', label: 'En-tête' },
  { name: 'media', label: 'Média' },
  { name: 'body', label: 'Corps' },
  { name: 'tags', label: 'Tags' },
  { name: 'metrics', label: 'Métriques' },
  { name: 'children', label: 'Sous-cartes' },
  { name: 'actions', label: 'Actions' },
];

/** Palette d'entit\u00e9s + champs tapotables + zones de slots (m\u00e9canique tap champ puis tap zone). */
export function CardBuilderPalette({
  entities,
  entity,
  pendingField,
  slots,
  onSelectEntity,
  onPickField,
  onPlaceSlot,
}: {
  entities: CmsEntityType[];
  entity: CmsEntityType | undefined;
  pendingField: string | null;
  slots: Partial<Record<CardSlotName, CardSlotBinding[]>>;
  onSelectEntity: (uid: string) => void;
  onPickField: (name: string) => void;
  onPlaceSlot: (slot: CardSlotName) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.gap}>
      <View style={styles.rowWrap}>
        {entities.map((e) => (
          <Pressable
            key={e.uid}
            accessibilityRole="button"
            onPress={() => onSelectEntity(e.uid)}
            style={[styles.choice, { backgroundColor: entity?.uid === e.uid ? theme.backgroundSelected : theme.backgroundElement }]}>
            <ThemedText>{e.displayName}</ThemedText>
          </Pressable>
        ))}
      </View>
      {entity ? (
        <View style={styles.rowWrap}>
          {entity.fields.map((field) => (
            <Pressable
              key={field.name}
              accessibilityRole="button"
              onPress={() => onPickField(field.name)}
              style={[styles.choice, { backgroundColor: pendingField === field.name ? theme.backgroundSelected : theme.backgroundElement }]}>
              <ThemedText>
                {field.fieldType === 'relation' ? '🔗' : '•'} {field.label || field.name}
              </ThemedText>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View style={styles.rowWrap}>
        {CARD_SLOTS.map((slot) => (
          <Pressable
            key={slot.name}
            accessibilityRole="button"
            onPress={() => onPlaceSlot(slot.name)}
            style={[styles.slotZone, { borderColor: theme.glassBorder, backgroundColor: theme.backgroundElement }]}>
            <ThemedText style={styles.slotLabel}>
              {slot.label} ({(slots[slot.name] ?? []).length})
            </ThemedText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: Spacing.three },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  choice: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' },
  slotZone: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.input, borderWidth: 1, justifyContent: 'center', flexGrow: 1, minWidth: 120 },
  slotLabel: { fontSize: 15 },
});
