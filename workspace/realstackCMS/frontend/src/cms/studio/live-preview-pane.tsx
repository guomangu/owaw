import { createElement, useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { RS_EDIT_MESSAGE, RS_PREVIEW_INIT_MESSAGE, type RsSource } from '@/cms/renderer/visual-edit';

type PreviewDevice = 'desktop' | 'tablet' | 'mobile';
type Target='page'|'card'|'social';
const WIDTHS: Record<PreviewDevice, string> = { desktop: '100%', tablet: '768px', mobile: '390px' };
const DEVICES: PreviewDevice[] = ['desktop', 'tablet', 'mobile'];

/**
 * Aperçu live split-screen du site public (D10) : iframe `/s/:siteSlug` + toggle
 * Desktop/Tablet/Mobile, handshake `rs:preview-init`, relai des clics `rs:edit`.
 */
export function LivePreviewPane({ siteSlug, path = '/', onEdit, draft, activeField }: { siteSlug: string; path?: string; onEdit: (src: RsSource) => void; draft?: unknown; activeField?: string }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [device, setDevice] = useState<PreviewDevice>('desktop');
  const [target,setTarget]=useState<Target>('page');
  const frameRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === RS_EDIT_MESSAGE && event.data.source) onEdit(event.data.source as RsSource);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onEdit]);

  const sendInit = useCallback(() => {
    frameRef.current?.contentWindow?.postMessage({ type: RS_PREVIEW_INIT_MESSAGE }, '*');
  }, []);
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='p'){e.preventDefault();setOpen(v=>!v)}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[]);
  useEffect(()=>{if(open)frameRef.current?.contentWindow?.postMessage({type:'rs:live-draft-patch',draft},'*')},[open,draft]);
  useEffect(()=>{if(open&&activeField)frameRef.current?.contentWindow?.postMessage({type:'rs:scroll-to-field',field:activeField},'*')},[open,activeField]);

  if (Platform.OS !== 'web') return null;
  return (
    <View style={styles.wrap}>
      <Pressable accessibilityRole="button" onPress={() => setOpen((v) => !v)} style={[styles.toggle, { backgroundColor: theme.accent, borderRadius: Radius.pill }]}>
        <ThemedText style={styles.toggleText}>{open ? 'Masquer l’aperçu live' : 'Aperçu live (édition visuelle)'}</ThemedText>
      </Pressable>
      {open ? (
        <View style={styles.pane}>
          <View style={styles.bar}>
            {DEVICES.map((d) => (
              <Pressable key={d} accessibilityRole="button" accessibilityState={{ selected: device === d }} onPress={() => setDevice(d)} style={[styles.chip, { borderColor: theme.glassBorder }, device === d && { backgroundColor: theme.accent }]}>
                <ThemedText style={styles.chipText}>{d}</ThemedText>
              </Pressable>
            ))}
            {(['page','card','social'] as Target[]).map(t=><Pressable key={t} accessibilityRole="button" accessibilityState={{ selected: target === t }} onPress={()=>setTarget(t)}><ThemedText>{target===t?'● ':''}{t==='page'?'Page complète':t==='card'?'Carte miniature':'Aperçu Social OG'}</ThemedText></Pressable>)}
          </View>
          <View style={[styles.split]}><View style={styles.editorColumn}><ThemedText>Entrée · édition</ThemedText></View><View style={[styles.frameWrap, { width: WIDTHS[device] } as never]}>
            {createElement('iframe', {
              ref: frameRef,
              src: `/s/${siteSlug}${path === '/' ? '' : path}`,
              onLoad: sendInit,
              title: 'aperçu live',
              'data-testid': 'live-preview',
              style: styles.frame,
            })}
          </View></View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  toggle: { alignSelf: 'flex-start', minHeight: 40, paddingHorizontal: Spacing.three, justifyContent: 'center' },
  toggleText: { color: '#ffffff', fontSize: 14, fontWeight: '600' },
  pane: { gap: Spacing.two },
  bar: { flexDirection: 'row', gap: Spacing.two },
  chip: { minHeight: 32, paddingHorizontal: Spacing.two, justifyContent: 'center', borderRadius: Radius.tag, borderWidth: 1 },
  chipText: { fontSize: 13, textTransform: 'capitalize' },
  frameWrap: { alignSelf: 'center', maxWidth: '100%' },
  split:{flexDirection:'row',width:'100%',gap:8},editorColumn:{width:'48%'},
  frame: { width: '100%', height: 560, border: '1px solid rgba(128,128,128,0.35)', borderRadius: 12, backgroundColor: '#fff' } as never,
});
