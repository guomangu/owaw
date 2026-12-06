import { describe, expect, it } from 'vitest';
import { addBlock, duplicateBlock, moveBlock, removeBlock, updateBlockField, type Block } from '@/cms/studio/blocks-model';

const base: Block[] = [
  { _type: 'hero', titre: 'A' },
  { _type: 'cta', texte: 'B' },
  { _type: 'gallery', titre: 'C' },
];

describe('blocks-model (D08)', () => {
  it('addBlock ajoute en fin avec valeurs par défaut', () => {
    const next = addBlock(base, 'hero', { titre: '' });
    expect(next).toHaveLength(4);
    expect(next[3]).toEqual({ _type: 'hero', titre: '' });
    expect(base).toHaveLength(3);
  });

  it('moveBlock réordonne (haut/bas bornés)', () => {
    expect(moveBlock(base, 2, 0).map((b) => b._type)).toEqual(['gallery', 'hero', 'cta']);
    expect(moveBlock(base, 0, -5).map((b) => b._type)).toEqual(['hero', 'cta', 'gallery']);
    expect(moveBlock(base, 0, 99).map((b) => b._type)).toEqual(['cta', 'gallery', 'hero']);
  });

  it('duplicateBlock copie en profondeur à droite du bloc', () => {
    const next = duplicateBlock(base, 0);
    expect(next).toHaveLength(4);
    expect(next[1]).toEqual({ _type: 'hero', titre: 'A' });
    expect(next[1]).not.toBe(base[0]);
  });

  it('removeBlock / updateBlockField', () => {
    expect(removeBlock(base, 1).map((b) => b._type)).toEqual(['hero', 'gallery']);
    expect(updateBlockField(base, 0, 'titre', 'Z')[0].titre).toBe('Z');
  });
});
