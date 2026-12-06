// Modèle pur des blocs polymorphes (D08) : opérations immuables sur un tableau de blocs.
export interface Block {
  _type: string;
  [key: string]: unknown;
}

/** Ajoute un bloc vide d'un composant en fin de liste. */
export function addBlock(blocks: Block[], type: string, defaults: Record<string, unknown> = {}): Block[] {
  return [...blocks, { _type: type, ...defaults }];
}

/** Déplace un bloc d'un index à l'autre (réordonnancement). */
export function moveBlock(blocks: Block[], from: number, to: number): Block[] {
  const next = [...blocks];
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, item);
  return next;
}

/** Duplique un bloc (copie profonde via JSON). */
export function duplicateBlock(blocks: Block[], index: number): Block[] {
  const copy = JSON.parse(JSON.stringify(blocks[index])) as Block;
  return [...blocks.slice(0, index + 1), copy, ...blocks.slice(index + 1)];
}

/** Supprime un bloc. */
export function removeBlock(blocks: Block[], index: number): Block[] {
  return blocks.filter((_, i) => i !== index);
}

/** Met à jour un champ d'un bloc. */
export function updateBlockField(blocks: Block[], index: number, field: string, value: unknown): Block[] {
  return blocks.map((b, i) => (i === index ? { ...b, [field]: value } : b));
}
