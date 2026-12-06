// Types AST Rich-Text côté client (miroir de backend/src/cms/richtext/richtext.types.ts).
export type RichtextMark = 'bold' | 'italic' | 'underline' | 'code' | 'link';

export interface RichtextText {
  type: 'text';
  text: string;
  marks?: RichtextMark[];
}

export interface RichtextLinkRef {
  entityUid: string;
  documentId: string;
}

export interface RichtextBlock {
  type: 'paragraph' | 'heading' | 'quote' | 'code' | 'callout';
  level?: 1 | 2 | 3;
  lang?: string;
  children: RichtextText[];
}

export interface RichtextList {
  type: 'list';
  ordered: boolean;
  items: RichtextText[][];
}

export interface RichtextLinkNode {
  type: 'link';
  href: string;
  docRef: RichtextLinkRef | null;
  children: RichtextText[];
}

export interface RichtextImageNode {
  type: 'image';
  mediaId: string;
  alt?: string;
  width?: number;
}

export type RichtextNode = RichtextBlock | RichtextList | RichtextLinkNode | RichtextImageNode;

export interface RichtextDoc {
  type: 'doc';
  version: 1;
  nodes: RichtextNode[];
}

export const isRichtextDoc = (value: unknown): value is RichtextDoc =>
  !!value && typeof value === 'object' && (value as { type?: unknown }).type === 'doc' && Array.isArray((value as { nodes?: unknown }).nodes);
