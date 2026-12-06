import { ScrollView, StyleSheet, View } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CmsCardTemplate, CmsDocumentPage, CmsView } from '../types';
import { RecursiveCard } from './recursive-card';

/** Rend une vue selon son displayMode (grid, list, map, table, kanban, carousel). */
export function ViewRenderer({
  view,
  page,
  templatesByUid,
  siteSlug,
}: {
  view: CmsView;
  page: CmsDocumentPage;
  templatesByUid: Map<string, CmsCardTemplate>;
  siteSlug: string;
}) {
  const theme = useTheme();
  const template = templatesByUid.get(view.cardTemplateUid);
  if (!template) return <ThemedText style={styles.empty}>Mod\u00e8le de carte introuvable : {view.cardTemplateUid}</ThemedText>;
  if (page.items.length === 0) return <ThemedText style={styles.empty}>Aucun contenu pour le moment.</ThemedText>;

  const renderCard = (doc: CmsDocumentPage['items'][number]) => (
    <RecursiveCard key={doc.id} doc={doc} template={template} templatesByUid={templatesByUid} depth={2} siteSlug={siteSlug} />
  );

  switch (view.displayMode) {
    case 'carousel':
      return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
          {page.items.map((doc) => (
            <View key={doc.id} style={styles.carouselItem}>
              {renderCard(doc)}
            </View>
          ))}
        </ScrollView>
      );
    case 'list':
    case 'map':
      return <View style={styles.list}>{page.items.map(renderCard)}</View>;
    case 'table':
      return (
        <View style={styles.list}>
          {page.items.map((doc) => (
            <View key={doc.id} style={[styles.row, { borderColor: theme.glassBorder }]}>
              {Object.entries(doc.data)
                .slice(0, 4)
                .map(([key, value]) => (
                  <ThemedText key={key} style={styles.cell} numberOfLines={1}>
                    {key} : {String(value)}
                  </ThemedText>
                ))}
            </View>
          ))}
        </View>
      );
    case 'kanban': {
      const groups = new Map<string, CmsDocumentPage['items']>();
      for (const doc of page.items) {
        const key = String(Object.values(doc.data)[0] ?? 'Sans statut');
        groups.set(key, [...(groups.get(key) ?? []), doc]);
      }
      return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.kanban}>
          {[...groups.entries()].map(([title, docs]) => (
            <View key={title} style={[styles.column, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText style={styles.columnTitle}>{title}</ThemedText>
              {docs.map(renderCard)}
            </View>
          ))}
        </ScrollView>
      );
    }
    case 'grid':
    default:
      return <View style={styles.grid}>{page.items.map(renderCard)}</View>;
  }
}

const styles = StyleSheet.create({
  empty: { fontSize: 17, opacity: 0.7, padding: Spacing.three },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  list: { gap: Spacing.three },
  carousel: { gap: Spacing.three },
  carouselItem: { width: 320 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, borderBottomWidth: 1 },
  cell: { fontSize: 15 },
  kanban: { gap: Spacing.three },
  column: { width: 300, borderRadius: 20, padding: Spacing.three, gap: Spacing.two },
  columnTitle: { fontSize: 17, fontWeight: '700' },
});
