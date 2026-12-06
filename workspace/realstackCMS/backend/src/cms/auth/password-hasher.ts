import argon2 from 'argon2'

/** Port de hachage de mots de passe (Argon2id par défaut, fake pour tests rapides). */
export interface PasswordHasher {
  hash: (password: string) => Promise<string>
  verify: (hash: string, password: string) => Promise<boolean>
}

/** Hasher Argon2id réel (options réduites possibles pour les tests). */
export function createArgon2Hasher(opts: { memoryCost?: number; timeCost?: number } = {}): PasswordHasher {
  return {
    hash: (password) => argon2.hash(password, { memoryCost: opts.memoryCost ?? 19_456, timeCost: opts.timeCost ?? 2, parallelism: 1 }),
    verify: (hash, password) => argon2.verify(hash, password),
  }
}

/** Hasher de test déterministe et rapide (NE PAS utiliser en production). */
export function createTestHasher(): PasswordHasher {
  return {
    hash: async (password) => `test$${password}`,
    verify: async (hash, password) => hash === `test$${password}`,
  }
}
