import { describe, expect, it } from 'vitest';
import {
  appendNode,
  emptyDoc,
  heading,
  linkNode,
  listNode,
  paragraph,
  setLastBlockText,
  toggleMarkLastBlock,
} from '@/cms/studio/richtext-model';

describe('richtext-model (D09)', () => {
  it('fabriques : paragraph/heading/list/link', () => {
    expect(paragraph('hello').type).toBe('paragraph');
    expect(heading(2, 'T')).toEqual({ type: 'heading', level: 2, children: [{ type: 'text', text: 'T', marks: ['bold'] }] });
    expect((listNode(true, ['a', 'b']) as { items: unknown[] }).items).toHaveLength(2);
    expect((linkNode('/article/x', 'voir', { entityUid: 'article', documentId: 'd1' }) as { docRef?: { documentId: string } }).docRef?.documentId).toBe('d1');
  });

  it('appendNode immuable + setLastBlockText conserve les marques', () => {
    let doc = emptyDoc();
    doc = appendNode(doc, paragraph('abc'));
    doc = toggleMarkLastBlock(doc, 'bold');
    doc = setLastBlockText(doc, 'abcd');
    const last = doc.nodes[0] as { children: { text: string; marks?: string[] }[] };
    expect(last.children[0].text).toBe('abcd');
    expect(last.children[0].marks).toContain('bold');
    expect(emptyDoc().nodes).toHaveLength(0);
  });

  it('toggleMarkLastBlock : on/off', () => {
    let doc = appendNode(emptyDoc(), paragraph('x'));
    doc = toggleMarkLastBlock(doc, 'italic');
    doc = toggleMarkLastBlock(doc, 'italic');
    const last = doc.nodes[0] as { children: { marks?: string[] }[] };
    expect(last.children[0].marks ?? []).not.toContain('italic');
  });
});
