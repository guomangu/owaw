import { Platform } from 'react-native';

export type AgentActionStatus = 'pending' | 'success' | 'error';

/**
 * Attributs DOM « Agent-First » pour BrowserOS / Playwright sur le web.
 * Retourne un objet vide sur iOS/Android afin de ne pas polluer les props natives.
 */
export function agentProps(
  action: string,
  context?: string,
  busy?: boolean,
): Record<string, string | boolean> {
  if (Platform.OS !== 'web') return {};
  return {
    'data-agent-action': action,
    ...(context ? { 'data-agent-context': context } : {}),
    ...(busy !== undefined ? { 'aria-busy': busy } : {}),
  };
}

/** Émet un CustomEvent déterministe `factory:action-status` consommable par les sondes QA. */
export function emitAgentEvent(
  action: string,
  status: AgentActionStatus,
  context?: string,
  detail?: string,
): void {
  if (typeof window === 'undefined' || typeof CustomEvent === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('factory:action-status', {
      detail: { action, status, context, detail, at: Date.now() },
    }),
  );
}
