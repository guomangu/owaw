import { StyleSheet, View } from 'react-native';
import { GlassSurface } from '@/components/glass-surface';
import { Spacing } from '@/constants/theme';
import type { CardSlotBinding, CmsCardTemplate, CmsDocument } from '../types';
import { CardSlotRenderer } from './card-slot-renderer';
import { RelationChip } from './relation-chip';
import { ThemedText } from '@/components/themed-text';

const SLOT_ORDER: (keyof CmsCardTemplate['slots'])[] = ['header', 'media', 'body', 'tags', 'metrics', 'children', 'actions'];

interface RecursiveCardProps {
  doc: CmsDocument;
  template: CmsCardTemplate;
  templatesByUid: Map<string, CmsCardTemplate>;
  depth?: number;
  ancestors?: Set<string>;
  siteSlug?: string;
}

function labelOf(doc: Partial<CmsDocument> & { id: string }): string {
  const first = Object.values(doc.data ?? {})[0];
  return typeof first === 'string' && first ? first : doc.slug ?? doc.id.slice(0, 8);
}

/**
 * Carte r\u00e9cursive L1\u2192L3 (verre empil\u00e9). Au-del\u00e0 du niveau 3, toute relation
 * imbriqu\u00e9e bascule en RelationChip ; les cycles rendent une puce _circularRef.
 */
export function RecursiveCard({ doc, template, templatesByUid, depth = 1, ancestors = new Set(), siteSlug = '' }: RecursiveCardProps) {
  const nextAncestors = new Set(ancestors).add(doc.id);
  const activeTemplate = template, emptySlots = !Object.values(activeTemplate?.slots ?? {}).some((list) => Array.isArray(list) && list.length > 0);
  const dataLines = Object.entries(doc.data ?? {}).filter(([key, value]) => !['slug', 'url'].includes(key) && (typeof value === 'string' || typeof value === 'number') && String(value).trim());
  const nested = (activeTemplate?.slots?.children ?? []).filter((b) => b.kind === 'nested_card') as Extract<CardSlotBinding, { kind: 'nested_card' }>[];

  return (
    <GlassSurface depth={Math.min(depth, 3) as 1 | 2 | 3} style={styles.card}>
      {emptySlots ? <View style={styles.fallback}><ThemedText type="subtitle">{labelOf(doc)}</ThemedText>{dataLines.filter(([, value]) => String(value) !== labelOf(doc)).map(([key, value]) => <ThemedText key={key}>{String(value)}</ThemedText>)}</View> : SLOT_ORDER.filter((slot) => slot !== 'children').map((slot) => {
        const bindings = activeTemplate?.slots?.[slot] ?? [];
        if (bindings.length === 0) return null;
        return <CardSlotRenderer key={slot} slot={slot} bindings={bindings} doc={doc} />;
      })}
      {nested.map((binding) => {
        const related = doc.relations?.[binding.relationField ?? ''];
        const list = Array.isArray(related) ? related : related ? [related] : [];
        const childTemplate = binding.cardTemplateUid ? templatesByUid.get(binding.cardTemplateUid) : undefined;
        if (depth >= 3 || !childTemplate) {
          return (
            <View key={binding.id} style={styles.chipsRow}>
              {list.map((item) => {
                const target = item as CmsDocument;
                if ('_circularRef' in target || nextAncestors.has(target.id)) {
                  return <RelationChip key={target.id} label={labelOf(target)} targetPath={`/s/${siteSlug}`} icon="🔁" />;
                }
                return (
                  <RelationChip
                    key={target.id}
                    label={labelOf(target)}
                    targetPath={`/s/${siteSlug}/${target.entityUid}/${target.slug ?? target.id}`}
                  />
                );
              })}
            </View>
          );
        }
        return (
          <View key={binding.id} style={styles.children}>
            {list.slice(0, binding.maxItems ?? 6).map((item) => {
              const target = item as CmsDocument;
              if ('_circularRef' in target || nextAncestors.has(target.id)) {
                return <RelationChip key={target.id} label={labelOf(target)} targetPath={`/s/${siteSlug}`} icon="🔁" />;
              }
              return (
                <RecursiveCard
                  key={target.id}
                  doc={target}
                  template={childTemplate}
                  templatesByUid={templatesByUid}
                  depth={depth + 1}
                  ancestors={nextAncestors}
                  siteSlug={siteSlug}
                />
              );
            })}
          </View>
        );
      })}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%' },
  fallback: { gap: Spacing.two },
  children: { gap: Spacing.two },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
