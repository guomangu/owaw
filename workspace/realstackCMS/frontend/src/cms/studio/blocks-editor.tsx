import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CmsComponent } from '../types';
import { addBlock, duplicateBlock, moveBlock, removeBlock, updateBlockField, type Block } from './blocks-model';
import { styles } from './blocks-editor-styles';

/** Éditeur de zone de blocs (D08) : ajouter, réordonner, dupliquer, plier, éditer les champs. */
export function BlocksEditor({
  components,
  value,
  onChange,
}: {
  components: CmsComponent[];
  value: Block[];
  onChange: (blocks: Block[]) => void;
}) {
  const theme = useTheme();
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());
  const [adding, setAdding] = useState(false);
  const blocks = Array.isArray(value) ? value : [];

  const toggle = (i: number) => {
    const next = new Set(collapsed);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    setCollapsed(next);
  };

  return (
    <GlassSurface depth={2}>
      <View style={styles.header}>
        <ThemedText type="smallBold">Blocs ({blocks.length})</ThemedText>
        <Pressable accessibilityRole="button" onPress={() => setAdding(!adding)} style={[styles.chip, { borderColor: theme.glassBorder, borderRadius: Radius.pill }]}>
          <ThemedText style={{ color: theme.text }}>+ Ajouter un bloc</ThemedText>
        </Pressable>
      </View>
      {adding
        ? components.map((c) => (
            <Pressable
              key={c.uid}
              accessibilityRole="button"
              onPress={() => {
                onChange(addBlock(blocks, c.uid, Object.fromEntries(c.fields.filter((f) => f.fieldType === 'string').map((f) => [f.name, '']))));
                setAdding(false);
              }}
              style={[styles.chip, { borderColor: theme.glassBorder, borderRadius: Radius.input }]}>
              <ThemedText style={{ color: theme.text }}>{c.displayName} ({c.uid})</ThemedText>
            </Pressable>
          ))
        : null}
      {blocks.map((block, i) => {
        const comp = components.find((c) => c.uid === block._type);
        return (
          <View key={i} style={[styles.block, { borderColor: theme.glassBorder }]}>
            <View style={styles.header}>
              <Pressable accessibilityRole="button" onPress={() => toggle(i)}>
                <ThemedText type="smallBold">{collapsed.has(i) ? '▸' : '▾'} {comp?.displayName ?? block._type}</ThemedText>
              </Pressable>
              <View style={styles.header}>
                <Pressable accessibilityRole="button" onPress={() => onChange(moveBlock(blocks, i, i - 1))} style={styles.mini}><ThemedText style={{ color: theme.text }}>↑</ThemedText></Pressable>
                <Pressable accessibilityRole="button" onPress={() => onChange(moveBlock(blocks, i, i + 1))} style={styles.mini}><ThemedText style={{ color: theme.text }}>↓</ThemedText></Pressable>
                <Pressable accessibilityRole="button" onPress={() => onChange(duplicateBlock(blocks, i))} style={styles.mini}><ThemedText style={{ color: theme.text }}>⧉</ThemedText></Pressable>
                <Pressable accessibilityRole="button" onPress={() => onChange(removeBlock(blocks, i))} style={styles.mini}><ThemedText style={{ color: theme.danger }}>✕</ThemedText></Pressable>
              </View>
            </View>
            {!collapsed.has(i)
              ? (comp?.fields ?? []).map((f) => (
                  <View key={f.name}>
                    <ThemedText type="smallBold" style={styles.label}>{f.label}</ThemedText>
                    <TextInput
                      value={String(block[f.name] ?? '')}
                      onChangeText={(text) => onChange(updateBlockField(blocks, i, f.name, text))}
                      placeholder={f.label}
                      placeholderTextColor={theme.textSecondary}
                      style={[styles.input, { color: theme.text, borderColor: theme.glassBorder }]}
                    />
                  </View>
                ))
              : null}
          </View>
        );
      })}
    </GlassSurface>
  );
}
