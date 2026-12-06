import { StyleSheet } from 'react-native';
import { MaxContentWidth, Spacing } from '@/constants/theme';

export const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { alignItems: 'center', paddingHorizontal: Spacing.three },
  inner: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.three },
  heading: { fontSize: 24, lineHeight: 32 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  list: { gap: Spacing.three },
  toolbar: { flexDirection: 'row', gap: Spacing.two },
  chip: { minHeight: 40, paddingHorizontal: Spacing.three, borderRadius: 9999, borderWidth: 1, justifyContent: 'center' },
  deleteDoc: { minHeight: 40, justifyContent: 'center', alignSelf: 'flex-start' },
});
