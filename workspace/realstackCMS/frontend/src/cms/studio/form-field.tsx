import { Platform, StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { useId } from 'react';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Champ de formulaire TDAH-Friendly : label permanent visible + micro-aide + erreur inline. */
export function FormField({
  label,
  hint,
  error,
  value,
  onChangeText,
  placeholder,
  autoCapitalize = 'none',
  keyboardType = 'default',
  multiline = false,
  secureTextEntry = false,
  editable = true,
  onSubmitEditing,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  keyboardType?: KeyboardTypeOptions;
  multiline?: boolean;
  secureTextEntry?: boolean;
  editable?: boolean;
  onSubmitEditing?: () => void;
}) {
  const theme = useTheme();
  const labelId = useId();
  return (
    <View style={styles.wrap}>
      <ThemedText nativeID={labelId} {...(Platform.OS === 'web' ? { role: 'label' as never } : {})} type="smallBold" style={[styles.label, { color: theme.text }]}>
        {label}
      </ThemedText>
      <TextInput
        aria-labelledby={labelId}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.textSecondary}
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        multiline={multiline}
        secureTextEntry={secureTextEntry}
        editable={editable}
        onSubmitEditing={onSubmitEditing}
        style={[
          styles.input,
          multiline && styles.multiline,
          {
            backgroundColor: theme.glass,
            color: theme.text,
            borderColor: error ? theme.danger : theme.glassBorder,
          },
        ]}
      />
      {hint ? <ThemedText style={[styles.hint, { color: theme.textSecondary }]}>{hint}</ThemedText> : null}
      {error ? <ThemedText style={[styles.err, { color: theme.danger }]}>{error}</ThemedText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.one },
  label: { fontSize: 14 },
  input: { minHeight: 48, borderRadius: Radius.input, borderWidth: 1, paddingHorizontal: Spacing.three, fontSize: 16 },
  multiline: { minHeight: 90, paddingVertical: Spacing.two },
  hint: { fontSize: 13 },
  err: { fontSize: 13, fontWeight: '600' },
});
