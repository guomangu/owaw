import { join } from 'node:path'
import { readJsonFile, writeJsonFile } from '../fs-util.mjs'

export const BLUEPRINT_FILE = 'realstack.blueprint.json'
export const CONFIG_FILE = 'realstack.config.json'

export const BLUEPRINT_TEMPLATE = {
  site: { slug: 'mon-site', name: 'Mon Site', defaultLocale: 'fr', locales: ['fr'], status: 'draft' },
  entityTypes: [
    {
      uid: 'article',
      displayName: 'Article',
      singularName: 'article',
      pluralName: 'articles',
      fields: [
        { name: 'titre', label: 'Titre', fieldType: 'string', required: true },
        { name: 'contenu', label: 'Contenu', fieldType: 'richtext' },
      ],
    },
  ],
  components: [],
  cardTemplates: [],
  views: [],
  pages: [{ slug: 'accueil', path: '/', title: 'Accueil', status: 'draft', blocks: [] }],
}

export const CONFIG_TEMPLATE = { baseUrl: 'http://localhost:3000', token: null, siteSlug: 'mon-site' }

/** `realstack init` : scaffold blueprint + config (sans écraser, sauf --force). */
export async function initCommand({ cwd = process.cwd(), force = false } = {}) {
  const blueprintPath = join(cwd, BLUEPRINT_FILE)
  const configPath = join(cwd, CONFIG_FILE)
  const existing = await readJsonFile(blueprintPath)
  if (existing && !force) throw new Error(`${BLUEPRINT_FILE} existe déjà (utilisez --force pour régénérer).`)
  await writeJsonFile(blueprintPath, BLUEPRINT_TEMPLATE)
  if (!(await readJsonFile(configPath)) || force) await writeJsonFile(configPath, CONFIG_TEMPLATE)
  return { blueprintPath, configPath, created: !existing }
}
