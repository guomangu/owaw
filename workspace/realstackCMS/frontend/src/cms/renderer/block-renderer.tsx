import { View } from 'react-native';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { CmsComponent } from '../types';
import type { Block } from '../studio/blocks-model';

/** Rend une zone de blocs (D08) côté Web/Mobile : chaque bloc selon son composant. */
export function BlockRenderer({ blocks, components }: { blocks: Block[]; components: CmsComponent[] }) {
  if (!Array.isArray(blocks) || blocks.length === 0) return null;
  return (
    <View style={{ gap: Spacing.two }}>
      {blocks.map((block, i) => {
        const comp = components.find((c) => c.uid === block._type);
        return (
          <GlassSurface key={i} depth={2}>
            <ThemedText type="subtitle">{comp?.displayName ?? block._type}</ThemedText>
            {(comp?.fields ?? []).map((f) => (
              <ThemedText key={f.name} style={{ marginTop: 4 }}>
                {f.label} : {String(block[f.name] ?? '—')}
              </ThemedText>
            ))}
          </GlassSurface>
        );
      })}
    </View>
  );
}
