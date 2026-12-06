import { StyleSheet } from 'react-native';
import { Spacing, Radius } from '@/constants/theme';

export const styles = StyleSheet.create({
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, flexWrap: 'wrap' },
  input: { minHeight: 44, borderRadius: Radius.card, borderWidth: 1, paddingHorizontal: Spacing.three, fontSize: 15 },
  field: { width: 110 },
  limit: { width: 70 },
  button: { minHeight: 44, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' },
  save: { backgroundColor: 'transparent', borderWidth: 1 },
  buttonText: { color: '#ffffff', fontWeight: '600' },
  link: { color: '#4945ff', fontWeight: '600' },
  danger: { color: '#d02b20', fontWeight: '600' },
  panel: { padding: Spacing.three },
  row: { flexDirection: 'row', gap: Spacing.three },
  msg: { fontSize: 13 },
});
