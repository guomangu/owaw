import { Alert, Platform } from 'react-native';

/** Boîte de confirmation unifiée Web + iOS/Android (évite les `window.confirm` dupliqués). */
export function confirmAction(
  title: string,
  message: string,
  onConfirm: () => void,
  destructiveLabel = 'Supprimer',
): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.confirm === 'function') {
    if (window.confirm(message)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Annuler', style: 'cancel' },
    { text: destructiveLabel, style: 'destructive', onPress: onConfirm },
  ]);
}
