import { Pressable, StyleSheet, View } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import type { CmsEntityType } from '../types';
import { ChoiceRow } from './choice-row';
import { CARDINALITY_LIST, cardinalityLabel } from './field-types';

const CARDINALITY_LABELS = CARDINALITY_LIST.map((c) => c.label);

/** Micro-bulle relation : entit\u00e9 cible + cardinalit\u00e9 + bascule lien inverse. */
export function RelationPickerBubble({
  entity,
  entities,
  target,
  setTarget,
  cardinality,
  setCardinality,
  inverse,
  setInverse,
}: {
  entity: CmsEntityType;
  entities: CmsEntityType[];
  target: string;
  setTarget: (v: string) => void;
  cardinality: string;
  setCardinality: (v: string) => void;
  inverse: boolean;
  setInverse: (v: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.wrap}>
      <ChoiceRow options={entities.map((e) => e.displayName)} selected={entities.find((e) => e.uid === target)?.displayName ?? ''} onSelect={(label) => setTarget(entities.find((e) => e.displayName === label)?.uid ?? '')} />
      <ChoiceRow options={CARDINALITY_LABELS} selected={cardinalityLabel(cardinality)} onSelect={(label) => setCardinality(CARDINALITY_LIST.find((c) => c.label === label)?.value ?? 'manyToOne')} />
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: inverse }}
        onPress={() => setInverse(!inverse)}
        style={styles.inverse}>
        <ThemedText style={styles.inverseText}>
          {inverse ? '☑' : '☐'} Cr\u00e9er aussi le lien inverse sur {target || '…'}
        </ThemedText>
      </Pressable>
      <ThemedText style={{ color: theme.textSecondary, fontSize: 13 }}>
        champ inverse propos\u00e9 : {entity.uid}s
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  inverse: { minHeight: 48, justifyContent: 'center' },
  inverseText: { fontSize: 15 },
});
