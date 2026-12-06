import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { isRichtextDoc, type RichtextDoc, type RichtextNode, type RichtextText } from '../types-richtext';

/** Rend un AST Rich-Text en composants natifs (Web + Mobile, sans WebView). */
export function RichtextRenderer({ value }: { value: unknown }) {
  const theme = useTheme();
  const router = useRouter();
  if (!isRichtextDoc(value)) {
    return <ThemedText>{typeof value === 'string' ? value : ''}</ThemedText>;
  }
  return (
    <View style={{ gap: Spacing.two }}>
      {(value as RichtextDoc).nodes.map((node, i) => (
        <NodeView key={i} node={node} theme={theme} router={router} />
      ))}
    </View>
  );
}

function inlineText(t: RichtextText, theme: ReturnType<typeof useTheme>, key: number) {
  const marks = new Set(t.marks ?? []);
  return (
    <ThemedText
      key={key}
      style={[
        marks.has('bold') ? { fontWeight: '700' } : null,
        marks.has('italic') ? { fontStyle: 'italic' } : null,
        marks.has('underline') ? { textDecorationLine: 'underline' } : null,
        marks.has('code') ? { fontFamily: 'monospace', backgroundColor: theme.backgroundElement } : null,
      ]}>
      {t.text}
    </ThemedText>
  );
}

function NodeView({ node, theme, router }: { node: RichtextNode; theme: ReturnType<typeof useTheme>; router: ReturnType<typeof useRouter> }) {
  if (node.type === 'heading') {
    return (
      <ThemedText type={node.level === 1 ? 'title' : 'subtitle'}>
        {node.children.map((c, i) => inlineText(c, theme, i))}
      </ThemedText>
    );
  }
  if (node.type === 'list') {
    return (
      <View style={{ gap: 4 }}>
        {node.items.map((item, i) => (
          <ThemedText key={i}>
            {node.ordered ? `${i + 1}. ` : '• '}
            {item.map((c, j) => inlineText(c, theme, j))}
          </ThemedText>
        ))}
      </View>
    );
  }
  if (node.type === 'link') {
    return (
      <Pressable
        accessibilityRole="link"
        onPress={() => {
          if (node.docRef) router.push(`/studio/${''}/content/${node.docRef.entityUid}` as never);
          else if (node.href.startsWith('/')) router.push(node.href as never);
        }}>
        <ThemedText style={{ color: theme.accent, textDecorationLine: 'underline' }}>
          {node.children.map((c, i) => inlineText(c, theme, i))}
        </ThemedText>
      </Pressable>
    );
  }
  if (node.type === 'image') {
    return <Image source={{ uri: `/api/v1/cms/media/${node.mediaId}` }} style={{ width: '100%', height: 180, borderRadius: 12 }} contentFit="cover" />;
  }
  return (
    <ThemedText>
      {node.children.map((c, i) => inlineText(c, theme, i))}
    </ThemedText>
  );
}
