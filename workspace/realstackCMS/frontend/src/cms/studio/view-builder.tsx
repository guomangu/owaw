import { useState } from 'react';
import { View } from 'react-native';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { StudioBtn } from './studio-btn';
import { ChoiceRow } from './choice-row';
import { FormField } from './form-field';
import { ViewBuilderOptions } from './view-builder-options';
import { FILTER_OPS, FILTER_OP_LABELS, SORT_DIRECTIONS, rowsToViewConfig, sortToString, type FilterRow, type SortDirection, type ViewBuilderState } from './view-query-builder';
import type { CmsEntityType, CmsField } from '../types';
const LIMIT_PRESETS = ['10', '20', '50', '100'];
function valueInput(field: CmsField | undefined, row: FilterRow, change: (value: string) => void) {
  const enums = field?.validationRules?.enumValues as string[] | undefined;
  if (field?.fieldType === 'boolean') return <ChoiceRow options={['true', 'false']} selected={row.value} onSelect={change} />;
  if (field?.fieldType === 'enum' && enums?.length) return <ChoiceRow options={enums} selected={row.value} onSelect={change} />;
  return <FormField label="Valeur attendue" value={row.value} onChangeText={change} keyboardType={['number', 'integer'].includes(field?.fieldType ?? '') ? 'numeric' : 'default'} />;
}
export function ViewBuilder({ entity, initial, onPreview, onSave }: { entity: CmsEntityType | null; initial?: ViewBuilderState | null; onPreview: (config: Record<string, unknown>) => void; onSave: (config: Record<string, unknown>) => void }) {
  const [rows, setRows] = useState<FilterRow[]>(initial?.rows ?? [{ field: '', op: '$eq', value: '' }]); const [sortField, setSort] = useState(initial?.sort ?? '');
  const [sortDir, setSortDir] = useState<SortDirection>(initial?.sortDir ?? 'croissant'); const [limit, setLimit] = useState(String(initial?.limit ?? 20));
  const [page, setPage] = useState(0); const [logic, setLogic] = useState('ET'); const [contextual, setContextual] = useState<string[]>([]); const [mode, setMode] = useState('card'); const [pageSize, setPageSize] = useState('20');
  const fields = entity?.fields ?? []; const labels = fields.map((field) => field.label || field.name); const name = (label: string) => fields.find((field) => (field.label || field.name) === label)?.name ?? label;
  const update = (index: number, patch: Partial<FilterRow>) => setRows(rows.map((row, i) => i === index ? { ...row, ...patch } : row));
  const config = entity ? { ...rowsToViewConfig(entity.uid, rows, sortToString(sortField, sortDir), Number(limit) || 20), filterLogic: logic, contextualFilters: contextual, viewMode: mode, paginationConfig: { pageSize: Number(pageSize), page } } : null;
  return <View style={{ gap: 8 }}><ThemedText type="smallBold">Filtres et conditions</ThemedText>{rows.map((row, index) => { const field = fields.find((item) => item.name === row.field); return <GlassSurface key={index}><ChoiceRow options={labels.length ? labels : ['(aucun champ)']} selected={field?.label || field?.name || ''} onSelect={(value) => update(index, { field: name(value), value: '' })} /><ChoiceRow options={FILTER_OPS.map((op) => FILTER_OP_LABELS[op])} selected={FILTER_OP_LABELS[row.op]} onSelect={(value) => update(index, { op: FILTER_OPS.find((op) => FILTER_OP_LABELS[op] === value) ?? '$eq' })} />{row.op !== '$null' ? valueInput(field, row, (value) => update(index, { value })) : null}<StudioBtn variant="danger" onPress={() => setRows(rows.filter((_, i) => i !== index))}><ThemedText>Retirer cette règle</ThemedText></StudioBtn></GlassSurface>; })}
    <StudioBtn onPress={() => setRows([...rows, { field: '', op: '$eq', value: '' }])}><ThemedText>+ Ajouter une condition</ThemedText></StudioBtn><ChoiceRow options={['aucun tri', ...labels]} selected={sortField ? fields.find((field) => field.name === sortField)?.label ?? sortField : 'aucun tri'} onSelect={(value) => setSort(value === 'aucun tri' ? '' : name(value))} />{sortField ? <ChoiceRow options={[...SORT_DIRECTIONS]} selected={sortDir} onSelect={(value) => setSortDir(value as SortDirection)} /> : null}
    <ChoiceRow options={LIMIT_PRESETS} selected={limit} onSelect={setLimit} /><ViewBuilderOptions logic={logic} setLogic={setLogic} contextual={contextual} setContextual={setContextual} mode={mode} setMode={setMode} pageSize={pageSize} setPageSize={setPageSize} page={page} setPage={setPage} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><StudioBtn variant="primary" disabled={!config} onPress={() => config && onPreview(config)}><ThemedText style={{ color: '#fff' }}>Voir le résultat</ThemedText></StudioBtn><StudioBtn disabled={!config} onPress={() => config && onSave(config)}><ThemedText>Enregistrer cette liste</ThemedText></StudioBtn></View>
  </View>;
}
