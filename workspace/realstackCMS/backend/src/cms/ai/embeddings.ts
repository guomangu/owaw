import { createHash } from 'node:crypto'

/** Fournisseur d'embeddings (D14) : mock déterministe (dev/test), Ollama local ou OpenAI — aucun verrouillage. */
export interface Embedder {
  embed: (texts: string[]) => Promise<number[][]>
  dim: number
}

export const DEFAULT_EMBEDDING_DIM = 1536

/** Embedding déterministe "sac de hachages" : cosinus significatif sur les tokens communs (dev/test sans réseau). */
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

function ollamaEmbedder(baseUrl: string, model: string, dim: number): Embedder {
  return {
    dim,
    embed: async (texts) => {
      const out: number[][] = []
      for (const text of texts) {
        const res = await fetch(`${baseUrl.replace(/\/$/, '')}/api/embed`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ model, input: text }),
        })
        if (!res.ok) throw new Error(`Ollama embed HTTP ${res.status}`)
        const body = (await res.json()) as { embeddings: number[][] }
        out.push(body.embeddings[0])
      }
      return out
    },
  }
}

function openaiEmbedder(apiKey: string, model: string, dim: number): Embedder {
  return {
    dim,
    embed: async (texts) => {
      const res = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model, input: texts }),
      })
      if (!res.ok) throw new Error(`OpenAI embeddings HTTP ${res.status}`)
      const body = (await res.json()) as { data: { embedding: number[] }[] }
      return body.data.map((d) => d.embedding)
    },
  }
}

/** Fabrique d'embedder selon l'env : EMBEDDING_PROVIDER = mock (défaut) | ollama | openai | off. */
export function createEmbedder(env: NodeJS.ProcessEnv = process.env): Embedder {
  const dim = Number(env.EMBEDDING_DIM ?? DEFAULT_EMBEDDING_DIM)
  const provider = env.EMBEDDING_PROVIDER ?? 'mock'
  if (provider === 'ollama') return ollamaEmbedder(env.OLLAMA_URL ?? 'http://127.0.0.1:11434', env.OLLAMA_EMBED_MODEL ?? 'nomic-embed-text', dim)
  if (provider === 'openai') {
    if (!env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY requis pour EMBEDDING_PROVIDER=openai')
    return openaiEmbedder(env.OPENAI_API_KEY, env.OPENAI_EMBED_MODEL ?? 'text-embedding-3-small', dim)
  }
  return { dim, embed: async (texts) => texts.map((t) => mockEmbed(t, dim)) }
}

export const isEmbeddingEnabled = (env: NodeJS.ProcessEnv = process.env): boolean => (env.EMBEDDING_PROVIDER ?? 'mock') !== 'off'
