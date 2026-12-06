import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cmsAdmin } from '../api/cms-admin-client';
import type { CmsEntityType } from '../types';
import { buildFieldBody } from './field-body';
import { ChoiceRow } from './choice-row';
import { RelationPickerBubble } from './relation-picker-bubble';
import { FIELD_TYPE_LIST, fieldTypeHint } from './field-types';

const FIELD_TYPE_LABELS = FIELD_TYPE_LIST.map((f) => f.label);

/** Bulle "+ Champ" : nom + type, puis micro-bulle relation si type relation. */
export function FieldAddBubble({ siteSlug, entity, entities, onDone, onClose }: {
  siteSlug: string;
  entity: CmsEntityType;
  entities: CmsEntityType[];
  onDone: () => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const [name, setName] = useState('');
  const [type, setType] = useState('string');
  const [target, setTarget] = useState<string>(entities[0]?.uid ?? '');
  const [cardinality, setCardinality] = useState('manyToOne');
  const [inverse, setInverse] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    try {
      await cmsAdmin.addField(siteSlug, entity.uid, buildFieldBody(entity, { name, type, target, cardinality, inverse }));
      onDone();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ajout impossible.');
    }
  };

  return (
    <GlassSurface depth={3}>
      <ThemedText type="smallBold">+ Champ sur {entity.displayName}</ThemedText>
      <TextInput
        placeholder="Nom du champ (ex. titre)"
        value={name}
        onChangeText={setName}
        autoCapitalize="none"
        style={[styles.input, { color: theme.text, borderColor: theme.glassBorder }]}
        placeholderTextColor={theme.textSecondary}
      />
      <ChoiceRow options={FIELD_TYPE_LABELS} selected={FIELD_TYPE_LIST.find((f) => f.type === type)?.label ?? type} onSelect={(label) => setType(FIELD_TYPE_LIST.find((f) => f.label === label)?.type ?? 'string')} />
      <ThemedText style={{ color: theme.textSecondary, fontSize: 13 }}>{fieldTypeHint(type)}</ThemedText>
      {type === 'relation' ? (
        <RelationPickerBubble
          entity={entity}
          entities={entities}
          target={target}
          setTarget={setTarget}
          cardinality={cardinality}
          setCardinality={setCardinality}
          inverse={inverse}
          setInverse={setInverse}
        />
      ) : null}
      {error ? <ThemedText style={{ color: theme.danger }}>{error}</ThemedText> : null}
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          onPress={() => void submit()}
          disabled={!name.trim()}
          style={[styles.tagButton, { backgroundColor: theme.accent, opacity: name.trim() ? 1 : 0.5 }]}>
          <ThemedText style={styles.tagText}>Ajouter</ThemedText>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onClose} style={[styles.tagButton, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText style={{ color: theme.text }}>Annuler</ThemedText>
        </Pressable>
      </View>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 48, borderWidth: 1, borderRadius: Radius.input, paddingHorizontal: Spacing.three, fontSize: 17 },
  row: { flexDirection: 'row', gap: Spacing.two },
  tagButton: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' },
  tagText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
