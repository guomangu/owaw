import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { RichtextRenderer } from '../renderer/richtext-renderer';
import type { RichtextDoc } from '../types-richtext';
import { appendNode, emptyDoc, heading, paragraph, setLastBlockText, toggleMarkLastBlock, linkNode, listNode } from './richtext-model';
import { styles } from './richtext-editor-styles';

/** Éditeur Rich-Text AST (D09) : barre d'outils + édition du dernier bloc + aperçu natif live. */
export function RichtextEditor({ value, onChange }: { value: unknown; onChange: (doc: RichtextDoc) => void }) {
  const theme = useTheme();
  const doc: RichtextDoc = (value as RichtextDoc)?.type === 'doc' ? (value as RichtextDoc) : emptyDoc();
  const [draft, setDraft] = useState('');
  const last = doc.nodes[doc.nodes.length - 1];
  const lastText = last && 'children' in last && Array.isArray(last.children) ? (last.children[0]?.text ?? '') : '';

  const commit = (next: RichtextDoc) => onChange(next);
  const addBlock = (node: Parameters<typeof appendNode>[1]) => commit(appendNode(doc, node));

  return (
    <GlassSurface depth={2}>
      <View style={styles.toolbar}>
        {(['bold', 'italic', 'underline', 'code'] as const).map((m) => (
          <Pressable key={m} accessibilityRole="button" onPress={() => commit(toggleMarkLastBlock(doc, m))} style={[styles.tool, { borderColor: theme.glassBorder, borderRadius: Radius.input }]}>
            <ThemedText style={{ color: theme.text }}>{m === 'bold' ? 'B' : m === 'italic' ? 'I' : m === 'underline' ? 'U' : '</>'}</ThemedText>
          </Pressable>
        ))}
        <Pressable accessibilityRole="button" onPress={() => addBlock(heading(2, draft))} style={[styles.tool, { borderColor: theme.glassBorder, borderRadius: Radius.input }]}>
          <ThemedText style={{ color: theme.text }}>H2</ThemedText>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => addBlock(paragraph(draft))} style={[styles.tool, { borderColor: theme.glassBorder, borderRadius: Radius.input }]}>
          <ThemedText style={{ color: theme.text }}>¶</ThemedText>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => addBlock(listNode(false, [draft || 'item']))} style={[styles.tool, { borderColor: theme.glassBorder, borderRadius: Radius.input }]}>
          <ThemedText style={{ color: theme.text }}>• liste</ThemedText>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => addBlock(linkNode(draft.startsWith('/') ? draft : '/', draft || 'lien'))} style={[styles.tool, { borderColor: theme.glassBorder, borderRadius: Radius.input }]}>
          <ThemedText style={{ color: theme.text }}>🔗</ThemedText>
        </Pressable>
      </View>
      <TextInput
        value={draft || lastText}
        onChangeText={(t) => {
          setDraft(t);
          commit(setLastBlockText(doc.nodes.length ? doc : appendNode(doc, paragraph('')), t));
        }}
        placeholder="Saisir du texte riche…"
        placeholderTextColor={theme.textSecondary}
        multiline
        style={[styles.input, { color: theme.text, borderColor: theme.glassBorder }]}
      />
      <View style={styles.preview}>
        <ThemedText type="smallBold" style={{ color: theme.textSecondary }}>Aperçu</ThemedText>
        <RichtextRenderer value={doc} />
      </View>
    </GlassSurface>
  );
}
