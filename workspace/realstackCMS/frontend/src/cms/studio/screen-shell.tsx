import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ThemeOverrideContext } from '@/hooks/theme-override-context';
import { craftTokens } from '@/constants/craft-tokens';
import { Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useRouter } from 'expo-router';
import { useStudioSiteSlug } from './use-studio-site-slug';
import { NotificationInboxDrawer } from './notification-inbox-drawer';

/** Enveloppe d'écran Studio : fond `neutral100`, en-tête façon HeaderLayout, contenu centré. */
export function ScreenShell({ title, headTitle, headerRight, breadcrumb, children }: { title: string; headTitle?: string; headerRight?: ReactNode; breadcrumb?: ReactNode; children: ReactNode }) {
  const theme = useTheme();
  const router=useRouter(),slug=useStudioSiteSlug();
  const [skipFocused,setSkipFocused]=useState(false),[inboxOpen,setInboxOpen]=useState(false);
  const mode=useSyncExternalStore(
    callback=>{if(typeof window==='undefined')return()=>{};window.addEventListener('craft-theme-mode',callback);return()=>window.removeEventListener('craft-theme-mode',callback)},
    ()=>typeof window==='undefined'?'system':localStorage.getItem('craft-theme-mode')??'system',
    ()=>'system',
  );
  const colors=mode==='dark'?craftTokens.dark:mode==='light'?{canvas:craftTokens.canvas,card:craftTokens.card,border:craftTokens.border,text:craftTokens.text,muted:craftTokens.muted,accent:craftTokens.accent}:null;
  useEffect(()=>{if(typeof document!=='undefined')document.title=headTitle??`${title} — RealStackCMS`},[headTitle,title]);
  const {width}=useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <ThemeOverrideContext.Provider value={colors?{background:colors.canvas,backgroundElement:colors.card,surface:colors.card,border:colors.border,text:colors.text,textSecondary:colors.muted,accent:colors.accent}:null}><View style={{flex:1}}><ScrollView
      style={[styles.screen, { backgroundColor: colors?.canvas??theme.background }]}
      contentContainerStyle={[
        styles.container,
        { paddingTop: Platform.OS === 'web' ? (width < 760 ? 56 : 32) : insets.top + Spacing.five + Spacing.three, paddingBottom: insets.bottom + BottomTabInset + Spacing.four },
      ]}>
      <View role={'main' as never} id="studio-main" tabIndex={-1} accessibilityLabel="Contenu principal" style={styles.inner}>
        <Pressable accessibilityRole="link" onFocus={()=>setSkipFocused(true)} onBlur={()=>setSkipFocused(false)} onPress={()=>document.getElementById('studio-main')?.focus()} style={[styles.skip,skipFocused&&styles.skipFocus,{backgroundColor:colors?.card??theme.backgroundElement,borderColor:colors?.border??theme.border}]}><ThemedText style={{color:colors?.text??theme.text}}>Aller au contenu principal</ThemedText></Pressable>
        <View accessibilityLiveRegion="polite" accessibilityLabel="Mises à jour du panneau" style={styles.live}><ThemedText>{title}</ThemedText></View>
        <View style={[styles.globalHeader,{backgroundColor:colors?.card??theme.backgroundElement,borderColor:colors?.border??theme.border}]}><View style={styles.breadcrumb}><ThemedText style={{color:colors?.muted??theme.textSecondary}}>Studio  ›  {slug}  ›  </ThemedText>{breadcrumb??<ThemedText>{title}</ThemedText>}</View><View style={styles.globalActions}><Pressable accessibilityRole="button" accessibilityLabel="Notifications" onPress={()=>setInboxOpen(true)}><ThemedText>♧ Notifications</ThemedText></Pressable><Pressable accessibilityRole="link" accessibilityLabel="Profil et réglages" onPress={()=>router.push(`/studio/${slug}/settings` as never)}><ThemedText>◉ Profil</ThemedText></Pressable></View></View>
        <View style={styles.header}>
          <ThemedText accessibilityRole="header" aria-level={1} type="subtitle" style={[styles.heading, { color: colors?.text??theme.text }]}>{title}</ThemedText>
          {headerRight}
        </View>
        <Pressable accessibilityRole="link" onPress={() => { if (typeof window !== 'undefined') window.location.assign('/studio'); }}><ThemedText style={{ color: colors?.accent??theme.accent }}>← Hub Studio</ThemedText></Pressable>
        <View>{children}</View>
      </View>
    </ScrollView><NotificationInboxDrawer siteSlug={slug} visible={inboxOpen} onClose={()=>setInboxOpen(false)} /></View></ThemeOverrideContext.Provider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  live: { position:'absolute',width:1,height:1,opacity:0 },
  skip: { position:'absolute',top:4,left:-9999,width:1,height:1,opacity:0,zIndex:20,padding:8,borderWidth:1,borderRadius:6 },
  skipFocus: { left:8,width:'auto',height:'auto',opacity:1 },
  globalHeader:{width:'100%',minHeight:48,paddingHorizontal:12,paddingVertical:8,borderWidth:1,borderRadius:8,flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',alignItems:'center',gap:12},
  breadcrumb:{flexDirection:'row',flexWrap:'wrap',alignItems:'center'},
  globalActions:{flexDirection:'row',flexWrap:'wrap',gap:16},
  container: { alignItems: 'center', paddingHorizontal: Spacing.four },
  inner: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.three },
  heading: { fontSize: 28, lineHeight: 36, fontWeight: '600' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.two },
});
