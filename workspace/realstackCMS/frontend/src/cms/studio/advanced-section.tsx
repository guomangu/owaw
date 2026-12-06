import React from 'react';
import { View, StyleSheet } from 'react-native';

interface AdvancedSectionProps {
  children: React.ReactNode;
}

/**
 * Section avancée pour les formulaires de configuration.
 * Utilisée pour encapsuler des éléments spécifiques dans l'interface Studio.
 */
export function AdvancedSection({ children }: AdvancedSectionProps) {
  return <View style={styles.container}>{children}</View>;
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    marginBottom: 16,
  },
});