import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { agentProps, emitAgentEvent } from '@/lib/agent-props';
import { ChoiceRow } from './choice-row';
import { FormField } from './form-field';
import {
  FILTER_OPS,
  FILTER_OP_LABELS,
  SORT_DIRECTIONS,
  rowsToViewConfig,
  sortToString,
  type FilterRow,
  type SortDirection,
  type ViewBuilderState,
} from './view-query-builder';
import type { CmsEntityType, CmsField } from '../types';

const LIMIT_PRESETS = ['10', '20', '50', '100'];

function renderTypeSafeValue(field: CmsField | undefined, row: FilterRow, onChange: (val: string) => void) {
  if (field?.fieldType === 'boolean') {
    return <ChoiceRow options={['Oui', 'Non']} selected={row.value === 'true' ? 'Oui' : row.value === 'false' ? 'Non' : ''} onSelect={(lbl) => onChange(lbl === 'Oui' ? 'true' : 'false')} />;
  }
  const extra = field as (CmsField & { validationRules?: { enumValues?: unknown } }) | undefined;
  const enumVals = Array.isArray(extra?.validationRules?.enumValues) ? (extra.validationRules.enumValues as string[]) : [];
  if (field?.fieldType === 'enum' && enumVals.length > 0) {
    return <ChoiceRow options={enumVals} selected={row.value} onSelect={onChange} />;
  }
  const placeholder = field?.fieldType === 'number' || field?.fieldType === 'integer' ? 'Ex. 50' : field?.fieldType === 'date' ? 'AAAA-MM-JJ' : 'Ex. En stock';
  return (
    <FormField
      label="Valeur attendue"
      value={row.value}
      onChangeText={onChange}
      placeholder={placeholder}
      keyboardType={field?.fieldType === 'number' || field?.fieldType === 'integer' ? 'numeric' : 'default'}
    />
  );
}

/** Constructeur visuel de vue (docs/14 §6) : briques numérotées, contrôles Type-Safe, zéro code. */
export function ViewBuilder({
  entity,
  initial,
  onPreview,
  onSave,
}: {
  entity: CmsEntityType | null;
  initial?: ViewBuilderState | null;
  onPreview: (config: Record<string, unknown>) => void;
  onSave: (config: Record<string, unknown>) => void;
}) {
  const theme = useTheme();
  const [rows, setRows] = useState<FilterRow[]>(initial?.rows ?? [{ field: '', op: '$eq', value: '' }]);
  const [sortField, setSortField] = useState(initial?.sort ?? '');
  const [sortDir, setSortDir] = useState<SortDirection>(initial?.sortDir ?? 'croissant');
  const [limit, setLimit] = useState(String(initial?.limit ?? 20));

  const fields = entity?.fields ?? [];
  const fieldLabels = fields.map((f) => f.label || f.name);
  const labelToName = (label: string) => fields.find((f) => (f.label || f.name) === label)?.name ?? label;
  const opLabels = FILTER_OPS.map((op) => FILTER_OP_LABELS[op]);
  const setRow = (i: number, patch: Partial<FilterRow>) => setRows(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const config = entity ? rowsToViewConfig(entity.uid, rows, sortToString(sortField, sortDir), Number(limit) || 20) : null;

  return (
    <View style={styles.stack}>
      <ThemedText type="smallBold">2. Quelles conditions ?</ThemedText>
      <ThemedText style={[styles.hint, { color: theme.textSecondary }]}>Ajoutez des règles : seules les fiches correspondantes s’affichent.</ThemedText>
      {rows.map((row, i) => {
        const activeField = fields.find((f) => f.name === row.field);
        return (
          <GlassSurface key={i} depth={3} style={styles.brick}>
            <ChoiceRow options={fieldLabels.length ? fieldLabels : ['(créez d’abord un champ)']} selected={activeField?.label || activeField?.name || ''} onSelect={(label) => setRow(i, { field: labelToName(label), value: '' })} />
            <ChoiceRow options={opLabels} selected={FILTER_OP_LABELS[row.op]} onSelect={(label) => setRow(i, { op: (FILTER_OPS.find((op) => FILTER_OP_LABELS[op] === label) ?? '$eq') as FilterRow['op'] })} />
            {row.op !== '$null' ? renderTypeSafeValue(activeField, row, (v) => setRow(i, { value: v })) : null}
            <Pressable accessibilityRole="button" onPress={() => setRows(rows.filter((_, idx) => idx !== i))} style={styles.remove}>
              <ThemedText style={{ color: theme.danger, fontWeight: '600' }}>✕ Retirer cette règle</ThemedText>
            </Pressable>
          </GlassSurface>
        );
      })}
      <Pressable accessibilityRole="button" onPress={() => setRows([...rows, { field: '', op: '$eq', value: '' }])} style={styles.addRule}>
        <ThemedText style={{ color: theme.accent, fontWeight: '600' }}>+ Ajouter une condition</ThemedText>
      </Pressable>
      <ThemedText type="smallBold">3. Dans quel ordre ?</ThemedText>
      <ChoiceRow options={['aucun tri', ...fieldLabels]} selected={sortField ? fields.find((f) => f.name === sortField)?.label || sortField : 'aucun tri'} onSelect={(label) => setSortField(label === 'aucun tri' ? '' : labelToName(label))} />
      {sortField ? <ChoiceRow options={[...SORT_DIRECTIONS]} selected={sortDir} onSelect={(d) => setSortDir(d as SortDirection)} /> : null}
      <ThemedText type="smallBold">4. Combien en afficher ?</ThemedText>
      <ChoiceRow options={LIMIT_PRESETS} selected={limit} onSelect={setLimit} />
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" disabled={!config} onPress={() => { if (config) { emitAgentEvent('preview-view', 'pending', entity?.uid); onPreview(config); } }} {...agentProps('preview-view', entity?.uid)} style={[styles.button, { backgroundColor: theme.accent, opacity: config ? 1 : 0.5 }]}>
          <ThemedText style={styles.buttonText}>Voir le résultat</ThemedText>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={!config} onPress={() => { if (config) { emitAgentEvent('save-view', 'pending', entity?.uid); onSave(config); } }} {...agentProps('save-view', entity?.uid)} style={[styles.button, styles.save, { borderColor: theme.glassBorder, opacity: config ? 1 : 0.5 }]}>
          <ThemedText style={{ color: theme.text, fontWeight: '600' }}>Enregistrer cette liste</ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.two },
  hint: { fontSize: 14, marginTop: -Spacing.one },
  brick: { padding: Spacing.two, gap: Spacing.two },
  addRule: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  remove: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  actions: { flexDirection: 'row', gap: Spacing.two, flexWrap: 'wrap' },
  button: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' },
  save: { backgroundColor: 'transparent', borderWidth: 1 },
  buttonText: { color: '#ffffff', fontWeight: '600' },
});
