import { describe, expect, it } from 'vitest';
import { formatRsSource, parseRsSource, RS_SOURCE_ATTR, studioEditPath } from '@/cms/renderer/visual-edit';

describe('visual-edit (D10) — protocole data-rs-source', () => {
  it('format/parse aller-retour', () => {
    const src = { entityUid: 'article', docId: 'd-1', field: 'titre', locale: 'fr' };
    expect(formatRsSource(src)).toBe('article:d-1:titre:fr');
    expect(parseRsSource('article:d-1:titre:fr')).toEqual(src);
  });

  it('parse rejette les valeurs invalides', () => {
    expect(parseRsSource('')).toBeNull();
    expect(parseRsSource('a:b:c')).toBeNull();
    expect(parseRsSource(':b:c:d')).toBeNull();
    expect(parseRsSource('a::c:')).toBeNull();
  });

  it('champ vide autorisé (niveau document), locale requise', () => {
    expect(parseRsSource('article:d-1::fr')).toEqual({ entityUid: 'article', docId: 'd-1', field: '', locale: 'fr' });
  });

  it('studioEditPath pointe l’atelier contenus avec doc/champ/locale', () => {
    expect(studioEditPath('demo', { entityUid: 'article', docId: 'd-1', field: 'titre', locale: 'fr' })).toBe(
      '/studio/demo/content/article?doc=d-1&field=titre&locale=fr'
    );
    expect(RS_SOURCE_ATTR).toBe('data-rs-source');
  });
});
