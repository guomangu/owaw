import { useEffect } from 'react';
import { Platform } from 'react-native';
import { parseRsSource, RS_EDIT_MESSAGE, RS_PREVIEW_INIT_MESSAGE, RS_SOURCE_ATTR } from '@/cms/renderer/visual-edit';

/**
 * Visual editing (D10) côté page publique (web) : activé par le message `rs:preview-init`
 * envoyé par le panneau Studio ; un clic sur `[data-rs-source]` notifie le parent via `rs:edit`.
 */
export function useVisualEditing() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof document === 'undefined') return;
    let active = false;
    const style = document.createElement('style');
    style.textContent = `[${RS_SOURCE_ATTR}]{cursor:pointer}[${RS_SOURCE_ATTR}]:hover{outline:2px dashed #4945ff;outline-offset:2px}`;
    document.head.appendChild(style);
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === RS_PREVIEW_INIT_MESSAGE) active = true;
    };
    const onClick = (event: MouseEvent) => {
      if (!active) return;
      const target = event.target as HTMLElement | null;
      const el = target?.closest?.(`[${RS_SOURCE_ATTR}]`);
      if (!el) return;
      const source = parseRsSource(el.getAttribute(RS_SOURCE_ATTR) ?? '');
      if (!source) return;
      event.preventDefault();
      event.stopPropagation();
      window.parent.postMessage({ type: RS_EDIT_MESSAGE, source }, '*');
    };
    window.addEventListener('message', onMessage);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('message', onMessage);
      document.removeEventListener('click', onClick, true);
      style.remove();
    };
  }, []);
}
