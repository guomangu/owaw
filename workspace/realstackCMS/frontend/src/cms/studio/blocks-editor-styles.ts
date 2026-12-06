import { StyleSheet } from 'react-native';
import { Radius, Spacing } from '@/constants/theme';

export const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two, marginBottom: Spacing.two },
  chip: { minHeight: 36, paddingHorizontal: Spacing.three, justifyContent: 'center', borderWidth: 1, marginBottom: Spacing.two },
  block: { borderWidth: 1, borderRadius: Radius.input, padding: Spacing.three, marginBottom: Spacing.two },
  mini: { minWidth: 32, minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  label: { marginBottom: 4 },
  input: { minHeight: 44, borderWidth: 1, borderRadius: Radius.input, paddingHorizontal: Spacing.three, fontSize: 16 },
});
