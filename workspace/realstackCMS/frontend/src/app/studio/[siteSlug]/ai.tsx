import { useCallback, useEffect, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { ScreenShell } from '@/cms/studio/screen-shell';
import { GlassSurface } from '@/components/glass-surface';
import { StudioBtn } from '@/cms/studio/studio-btn';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsAi } from '@/cms/api/cms-ai-client';
import { SnapshotList } from '@/cms/studio/snapshot-list';
import { TokenCreatePanel } from '@/cms/studio/token-create-panel';

type Tab = 'quickstart' | 'blueprint' | 'export';
export default function AiScreen() {
  const theme = useTheme(), slug = useStudioSiteSlug();
  const [msg, setMsg] = useState(''), [audit, setAudit] = useState<{brokenCount:number;checkedCount:number}|null>(null);
  const [tab, setTab] = useState<Tab>('quickstart'), [guide, setGuide] = useState(''), [blueprint, setBlueprint] = useState('{\n  "site": { "slug": "nouveau-site-ia", "name": "Nouveau site IA" }\n}');
  const [preview, setPreview] = useState(''), [compact, setCompact] = useState(''), [patch, setPatch] = useState('{\n  "operations": []\n}'), [mcpResult, setMcpResult] = useState(''), [busy, setBusy] = useState('');
  const fetchCaps = useCallback((signal: AbortSignal) => cmsAi.capabilities(slug, signal), [slug]);
  const caps = useCmsQuery(fetchCaps, `ai:${slug}:capabilities`);
  useEffect(() => { if (!slug || typeof window === 'undefined') return; const controller=new AbortController(); let active=true;
    void cmsAi.llms(controller.signal).then(text=>{if(active)setGuide(text)}).catch(e=>{if(active&&!controller.signal.aborted)setMsg(e instanceof Error?e.message:'Guide indisponible.')});
    return()=>{active=false;controller.abort()};
  },[slug]);
  const act = async (name:string, run:()=>Promise<unknown>, done:(result:unknown)=>void) => { setBusy(name);setMsg('');try{done(await run())}catch(e){setMsg(e instanceof Error?e.message:'Action impossible.')}finally{setBusy('')} };
  const estimate = Math.ceil(blueprint.length / 4);
  const auditLinks = () => void act('audit',()=>cmsAi.auditLinks(slug),r=>setAudit(r as {brokenCount:number;checkedCount:number}));
  const copy = async () => { try { await navigator.clipboard.writeText(guide);setMsg('llms.txt copié.'); } catch { setMsg('Copie impossible dans ce navigateur.'); } };
  const runBlueprint = (dryRun:boolean) => void act(dryRun?'preview':'apply',()=>cmsAi.applyBlueprint({siteSlug:slug,blueprint:JSON.parse(blueprint),dryRun}),r=>{setPreview(JSON.stringify(r,null,2));setMsg(dryRun?'Prévisualisation terminée.':'Blueprint appliqué.');});
  const exportCompact = () => void act('export',()=>cmsAi.exportSite(slug,false),r=>setCompact(JSON.stringify(r,null,2)));
  const preset = {preset:'starter',slug,name:'Nouveau site IA',brandColor:theme.accent,locales:['fr'],seedCount:3};
  const presetTokens = Math.ceil(JSON.stringify(preset).length / 4);
  const buildPreset = (dryRun:boolean) => void act(dryRun?'preset-preview':'preset-apply',()=>cmsAi.compileSitePreset({...preset,dryRun}),r=>{setPreview(JSON.stringify(r,null,2));setMsg(dryRun?'Aperçu du site prêt.':'Site de démarrage créé.');});
  const testPatch = () => void act('mcp',()=>cmsAi.mcp({jsonrpc:'2.0',id:Date.now(),method:'tools/call',params:{name:'cms_patch_compact',arguments:{siteSlug:slug,operations:JSON.parse(patch).operations??[],dryRun:true}}}),r=>setMcpResult(JSON.stringify(r,null,2)));
  return <ScreenShell title={`Console IA — /${slug}`}><View style={{gap:14}}>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{([['quickstart','llms.txt'],['blueprint','Blueprint'],['export','Export compact']] as [Tab,string][]).map(([id,label])=><StudioBtn key={id} variant={tab===id?'primary':'secondary'} accessibilityState={{selected:tab===id}} onPress={()=>setTab(id)}><ThemedText style={{color:tab===id?'#fff':theme.text}}>{label}</ThemedText></StudioBtn>)}</View>
    {caps.data?<GlassSurface depth={2}><ThemedText type="smallBold">Capacités IA · protocole {caps.data.protocolVersion}</ThemedText><ThemedText style={{color:theme.textSecondary}}>{caps.data.fieldTypes.length} types de champs · profondeur {caps.data.maxVisualCardDepth} · {caps.data.displayModes.length} modes</ThemedText></GlassSurface>:null}
    <GlassSurface depth={2}><ThemedText type="subtitle">1-Click · Site de démarrage IA</ThemedText><ThemedText>{presetTokens} tokens estimés · limite 100 tokens</ThemedText><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><StudioBtn disabled={!!busy||presetTokens>100} onPress={()=>buildPreset(true)}><ThemedText>Prévisualiser</ThemedText></StudioBtn><StudioBtn variant="primary" disabled={!!busy||presetTokens>100} onPress={()=>buildPreset(false)}><ThemedText style={{color:'#fff'}}>Créer ce site</ThemedText></StudioBtn></View>{preview?<ScrollView style={{maxHeight:160}}><ThemedText selectable>{preview}</ThemedText></ScrollView>:null}</GlassSurface>
    {tab==='quickstart'?<GlassSurface depth={2}><ThemedText type="subtitle">Aperçu public · llms.txt</ThemedText><ThemedText accessibilityRole="link" accessibilityLabel="URL publique llms.txt">/s/{slug}/llms.txt</ThemedText>{guide?<ScrollView style={{maxHeight:280}}><ThemedText selectable>{guide}</ThemedText></ScrollView>:<ThemedText>{busy==='guide'?'Chargement…':'Chargement du guide…'}</ThemedText>}<StudioBtn disabled={!guide} onPress={()=>void copy()}><ThemedText>Copier llms.txt</ThemedText></StudioBtn></GlassSurface>:null}
    {tab==='blueprint'?<GlassSurface depth={2}><ThemedText type="subtitle">Macro-Blueprint · bac à sable</ThemedText><TextInput accessibilityLabel="Blueprint JSON" multiline value={blueprint} onChangeText={setBlueprint} style={{minHeight:140,padding:12,borderWidth:1,borderColor:theme.border,borderRadius:10,color:theme.text}}/><ThemedText>Estimation : ~{estimate} tokens (JSON / 4)</ThemedText><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><StudioBtn disabled={!!busy} onPress={()=>runBlueprint(true)}><ThemedText>{busy==='preview'?'Test…':'Dry-run'}</ThemedText></StudioBtn><StudioBtn variant="primary" disabled={!!busy} onPress={()=>runBlueprint(false)}><ThemedText style={{color:'#fff'}}>{busy==='apply'?'Application…':'Appliquer'}</ThemedText></StudioBtn></View>{preview?<ThemedText selectable>{preview}</ThemedText>:null}</GlassSurface>:null}
    {tab==='export'?<GlassSurface depth={2}><ThemedText type="subtitle">Export compact du site</ThemedText><ThemedText>Configuration et schéma, sans documents de contenu.</ThemedText><StudioBtn disabled={!!busy} onPress={exportCompact}><ThemedText>{busy==='export'?'Export…':'Générer l’export compact'}</ThemedText></StudioBtn>{compact?<ScrollView style={{maxHeight:300}}><ThemedText selectable>{compact}</ThemedText></ScrollView>:null}</GlassSurface>:null}
    <GlassSurface depth={2}><ThemedText type="subtitle">MCP · Incremental Compact Patch</ThemedText><ThemedText accessibilityLabel="MCP endpoint">Endpoint : POST /api/v1/ai/mcp · JSON-RPC 2.0</ThemedText><ThemedText style={{color:theme.textSecondary}}>Dry-run en lecture seule : validez un patch compact avant de l’appliquer.</ThemedText><TextInput accessibilityLabel="Compact patch JSON" multiline value={patch} onChangeText={setPatch} style={{minHeight:110,padding:12,borderWidth:1,borderColor:theme.border,borderRadius:10,color:theme.text}}/><StudioBtn disabled={!!busy} onPress={testPatch}><ThemedText>{busy==='mcp'?'Test en cours…':'Tester le patch compact'}</ThemedText></StudioBtn>{mcpResult?<ScrollView style={{maxHeight:220}}><ThemedText selectable>{mcpResult}</ThemedText></ScrollView>:null}</GlassSurface>
    <GlassSurface depth={1}><ThemedText type="smallBold">Outils IA avancés</ThemedText><StudioBtn disabled={!!busy} onPress={auditLinks}><ThemedText>{busy==='audit'?'Audit…':'Auditer les liens du site'}</ThemedText></StudioBtn>{audit?<ThemedText>{audit.checkedCount} liens vérifiés • {audit.brokenCount} liens brisés</ThemedText>:null}<TokenCreatePanel onError={setMsg}/><SnapshotList siteSlug={slug} onMessage={setMsg}/></GlassSurface>
    {msg?<ThemedText accessibilityRole="alert" style={{color:theme.danger}}>{msg}</ThemedText>:null}
  </View></ScreenShell>;
}
