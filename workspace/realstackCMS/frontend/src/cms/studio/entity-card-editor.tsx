import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { agentProps } from '@/lib/agent-props';
import { entityKindLabel, fieldTypeLabel } from './field-types';
import type { CmsEntityType, CmsField } from '../types';

const FIELD_ICONS: Record<string, string> = { string: 'Aa', number: '#', boolean: '☑', geo_point: '📍', relation: '🔗', media: '🖼', enum: '🏷', date: '📅' };

/** Carte L2 d'une entité avec ses champs en tags + accès direct aux fiches Contenus. */
export function EntityCardEditor({
  siteSlug,
  entity,
  onAddField,
  onRename,
  onDelete,
  onDeleteField,
  onEditField,
  onSettings,
  onMoveField,
}: {
  siteSlug: string;
  entity: CmsEntityType;
  onAddField: () => void;
  onRename?: (entity: CmsEntityType) => void;
  onDelete?: (entity: CmsEntityType) => void;
  onDeleteField?: (fieldName: string) => void;
  onEditField?: (field: CmsField) => void;
  onSettings?: () => void;
  onMoveField?: (fieldName: string, offset: number) => void;
}) {
  const theme = useTheme();
  const router = useRouter();
  return (
    <GlassSurface depth={2}>
      <View style={styles.header}>
        <ThemedText type="smallBold">{entity.icon ?? '🗂'} {entity.displayName}</ThemedText>
        <ThemedText style={[styles.kindTag, { backgroundColor: theme.backgroundElement, color: theme.textSecondary }]}>
          {entityKindLabel(entity.kind)}
        </ThemedText>
        <Pressable accessibilityRole="link" onPress={() => router.push(`/studio/${siteSlug}/content/${entity.uid}`)} {...agentProps('open-entity-content', entity.uid)} style={[styles.tag, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText style={{ color: theme.accent, fontWeight: '600' }}>Gérer les fiches ›</ThemedText>
        </Pressable>
      </View>
      <View style={styles.actionsRow}>
        {onRename ? (
          <Pressable accessibilityRole="button" onPress={() => onRename(entity)} style={[styles.miniAction, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText style={{ color: theme.accent, fontWeight: '600', fontSize: 13 }}>Renommer</ThemedText>
          </Pressable>
        ) : null}
        {onSettings ? <Pressable accessibilityRole="button" onPress={onSettings}><ThemedText style={{ color: theme.accent }}>Réglages</ThemedText></Pressable> : null}
        {onDelete ? (
          <Pressable accessibilityRole="button" onPress={() => onDelete(entity)} style={[styles.miniAction, { backgroundColor: theme.dangerSoft }]}>
            <ThemedText style={{ color: theme.danger, fontWeight: '600', fontSize: 13 }}>Supprimer</ThemedText>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.tagsRow}>
        {entity.fields.map((field: CmsField, index) => (
          <View key={field.name} style={[styles.fieldTag, { backgroundColor: theme.backgroundElement, borderColor: theme.glassBorder }]}>
            <ThemedText style={styles.fieldIcon}>{FIELD_ICONS[field.fieldType] ?? '•'}</ThemedText>
            <ThemedText style={styles.fieldText}>
              {field.label || field.name}
              {field.fieldType === 'relation' && field.relationConfig ? ` → ${field.relationConfig.targetEntityUid}` : ''}
            </ThemedText>
            <ThemedText style={[styles.typeTag, { color: theme.textSecondary }]}>{fieldTypeLabel(field.fieldType)}</ThemedText>
            {onEditField ? <Pressable accessibilityRole="button" onPress={() => onEditField(field)}><ThemedText style={{ color: theme.accent }}>Modifier</ThemedText></Pressable> : null}
            {onMoveField ? <><Pressable accessibilityRole="button" accessibilityLabel="Monter le champ" onPress={() => onMoveField(field.name, -1)} disabled={index === 0}><ThemedText>↑</ThemedText></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Descendre le champ" onPress={() => onMoveField(field.name, 1)} disabled={index === entity.fields.length - 1}><ThemedText>↓</ThemedText></Pressable></> : null}
            {onDeleteField ? (
              <Pressable accessibilityRole="button" onPress={() => onDeleteField(field.name)} hitSlop={8}>
                <ThemedText style={{ color: theme.danger, fontWeight: '700' }}>✕</ThemedText>
              </Pressable>
            ) : null}
          </View>
        ))}
        <Pressable accessibilityRole="button" onPress={onAddField} {...agentProps('add-field', entity.uid)} style={[styles.tag, { backgroundColor: theme.accent, borderRadius: Radius.pill }]}>
          <ThemedText style={styles.addText}>+ Ajouter un champ</ThemedText>
        </Pressable>
      </View>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.two },
  actionsRow: { flexDirection: 'row', gap: Spacing.two },
  miniAction: { minHeight: 44, paddingHorizontal: Spacing.three, borderRadius: Radius.tag, justifyContent: 'center' },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  fieldTag: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, minHeight: 48, paddingHorizontal: Spacing.two + Spacing.half, borderRadius: Radius.tag, borderWidth: 1 },
  fieldIcon: { fontSize: 14 },
  fieldText: { fontSize: 15 },
  typeTag: { fontSize: 11 },
  kindTag: { fontSize: 12, paddingHorizontal: Spacing.two, paddingVertical: Spacing.one, borderRadius: Radius.pill },
  tag: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.tag, justifyContent: 'center' },
  addText: { color: '#ffffff', fontSize: 15, fontWeight: '600' },
});
