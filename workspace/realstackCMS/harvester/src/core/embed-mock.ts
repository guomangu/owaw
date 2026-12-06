import { createHash } from 'node:crypto'

/** Embedding déterministe local (sac de hachages normalisé) — miroir du mock backend, sans réseau. */
export function mockEmbed(text: string, dim: number): number[] {
  const vec = new Array<number>(dim).fill(0)
  for (const token of text.toLowerCase().split(/[^a-z0-9à-ÿ]+/i).filter(Boolean)) {
    const h = createHash('sha1').update(token).digest()
    const bucket = h.readUInt32BE(0) % dim
    vec[bucket] += 1 + (h.readUInt8(4) % 3) / 10
  }
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1
  return vec.map((v) => v / norm)
}

/** Cosinus entre deux vecteurs (utilisé par le store mémoire de tests). */
export function cosine(a: number[], b: number[]): number {
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  return dot / ((Math.sqrt(na) || 1) * (Math.sqrt(nb) || 1))
}
