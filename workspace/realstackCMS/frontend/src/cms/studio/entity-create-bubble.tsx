import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cmsAdmin } from '../api/cms-admin-client';
import { ChoiceRow } from './choice-row';
import { FormField } from './form-field';
import { ENTITY_KINDS } from './field-types';

/** Bulle "+ Entité" progressive : 2 champs (uid + nom affiché). */
export function EntityCreateBubble({ siteSlug, onCreated }: { siteSlug: string; onCreated: () => void }) {
  const theme = useTheme();
  const [newUid, setNewUid] = useState('');
  const [newName, setNewName] = useState('');
  const [kind, setKind] = useState<'collection' | 'single'>('collection');
  const [error, setError] = useState<string | null>(null);
  const [notice,setNotice]=useState('');const [saving,setSaving]=useState(false);

  const createEntity = async () => {
    setError(null);setNotice('');setSaving(true);
    try {
      await cmsAdmin.createEntityType(siteSlug, {
        uid: newUid.trim(),
        displayName: newName.trim(),
        singularName: newName.trim(),
        pluralName: `${newUid.trim()}s`,
        kind,
        icon: 'file-text',
        hasGeo: false,
        fields: [],
      });
      setNewUid('');
      setNewName('');
      setNotice('Type de fiche créé.');
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Création impossible.');
    } finally { setSaving(false); }
  };

  return (
    <GlassSurface depth={2}>
      <ThemedText type="smallBold">+ Type de fiche</ThemedText>
      <ThemedText style={{ color: theme.textSecondary, fontSize: 13 }}>Définit les informations à collecter (ex. un produit, un article).</ThemedText>
      <FormField label="Identifiant" placeholder="Identifiant (ex. article)" value={newUid} onChangeText={value=>setNewUid(value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9_-]+/g,'-').replace(/^-+|-+$/g,''))} autoCapitalize="none" />
      <FormField label="Nom affiché" placeholder="Nom affiché (ex. Article)" value={newName} onChangeText={setNewName} />
      <ChoiceRow
        options={ENTITY_KINDS.map((k) => k.label)}
        selected={ENTITY_KINDS.find((k) => k.kind === kind)?.label ?? ''}
        onSelect={(label) => setKind(ENTITY_KINDS.find((k) => k.label === label)?.kind ?? 'collection')}
      />
      <ThemedText style={{ color: theme.textSecondary, fontSize: 13 }}>{ENTITY_KINDS.find((k) => k.kind === kind)?.hint}</ThemedText>
      {error ? <ThemedText accessibilityRole="alert" style={{ color: theme.danger }}>{error}</ThemedText> : null}{notice?<ThemedText accessibilityLiveRegion="polite">{notice}</ThemedText>:null}
      <Pressable
        accessibilityRole="button"
        onPress={() => void createEntity()}
        disabled={saving || !newUid.trim() || !newName.trim()}
        style={[styles.tagButton, { backgroundColor: theme.accent, opacity: !saving && newUid.trim() && newName.trim() ? 1 : 0.5 }]}>
        <ThemedText style={styles.tagText}>{saving?'Création…':'Créer le type de fiche'}</ThemedText>
      </Pressable>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  tagButton: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center', alignSelf: 'flex-start' },
  tagText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
