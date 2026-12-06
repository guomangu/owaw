import { StyleSheet } from 'react-native';

import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';

export const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { alignItems: 'center', paddingHorizontal: Spacing.three },
  inner: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.three },
  heading: { fontSize: 26, lineHeight: 34 },
  label: { fontSize: 14, marginBottom: Spacing.one, marginTop: Spacing.two },
  input: { minHeight: 48, borderRadius: Radius.card, borderWidth: 1, paddingHorizontal: Spacing.three, fontSize: 16 },
  error: { fontSize: 14, marginTop: Spacing.two },
  button: { minHeight: 48, borderRadius: Radius.pill, justifyContent: 'center', alignItems: 'center', marginTop: Spacing.three },
  oidc: { backgroundColor: 'transparent', borderWidth: 1 },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  pressed: { opacity: 0.78 },
});
