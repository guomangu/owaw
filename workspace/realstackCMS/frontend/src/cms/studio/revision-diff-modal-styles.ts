import { StyleSheet } from 'react-native';
import { Spacing, Radius } from '@/constants/theme';

export const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: Spacing.four },
  modal: { maxHeight: '80%', padding: Spacing.four, borderRadius: Radius.card },
  title: { fontSize: 20, marginBottom: Spacing.two },
  label: { fontSize: 13, marginTop: Spacing.two, marginBottom: Spacing.one },
  diff: { marginTop: Spacing.two, maxHeight: 220 },
  field: { fontSize: 13, marginBottom: Spacing.one },
  actions: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.three },
  button: { minHeight: 44, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' },
  buttonText: { color: '#ffffff', fontWeight: '600' },
  close: { backgroundColor: 'transparent', borderWidth: 1 },
});
