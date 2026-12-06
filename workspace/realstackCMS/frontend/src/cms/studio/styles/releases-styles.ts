import { StyleSheet } from 'react-native';
import { Radius, Spacing } from '@/constants/theme';

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, flexWrap: 'wrap' },
  input: { flex: 1, minHeight: 44, borderWidth: 1, borderRadius: Radius.input, paddingHorizontal: Spacing.three, fontSize: 16 },
  btn: { minHeight: 44, paddingHorizontal: Spacing.three, justifyContent: 'center' },
  chip: { minHeight: 36, paddingHorizontal: Spacing.two, justifyContent: 'center', borderWidth: 1 },
  btnText: { color: '#ffffff', fontWeight: '600' },
});
