import { StyleSheet } from 'react-native';
import { Radius, Spacing } from '@/constants/theme';

export const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, marginBottom: Spacing.two },
  tool: { minHeight: 36, minWidth: 40, paddingHorizontal: Spacing.two, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  input: { minHeight: 80, borderWidth: 1, borderRadius: Radius.input, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 16, textAlignVertical: 'top' },
  preview: { marginTop: Spacing.three, gap: Spacing.two },
});
