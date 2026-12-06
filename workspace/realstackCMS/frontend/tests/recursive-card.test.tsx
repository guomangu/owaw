import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RecursiveCard } from '../src/cms/renderer/recursive-card'
import type { CmsCardTemplate, CmsDocument } from '../src/cms/types'

vi.mock('expo-router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  Link: ({ children }: { children: unknown }) => children,
}))
vi.mock('expo-image', () => ({ Image: () => null }))

const doc: CmsDocument = {
  id: 'doc-1',
  documentId: 'doc-1',
  entityUid: 'article',
  slug: 'hello',
  locale: 'fr',
  status: 'published',
  data: { titre: 'Bonjour le monde' },
  relations: {},
  computed: {},
  version: 1,
  publishedAt: null,
  createdAt: '',
  updatedAt: '',
}

const template: CmsCardTemplate = {
  id: 't1',
  uid: 'article-card',
  name: 'Carte article',
  entityUid: 'article',
  defaultDepth: 1,
  layoutVariant: 'default',
  slots: { header: [{ id: 'b1', kind: 'field', path: 'titre', widget: 'text' }] },
}

describe('RecursiveCard', () => {
  it('rend le champ header du document', () => {
    render(<RecursiveCard doc={doc} template={template} templatesByUid={new Map([[template.uid, template]])} />)
    expect(screen.getByText('Bonjour le monde')).toBeTruthy()
  })

  it('rend une puce de repli sur relation cyclique (anti-cycle, sans crash)', () => {
    const cyclic: CmsDocument = { ...doc, relations: { articles: { _circularRef: true, id: 'doc-1' } } }
    const tpl: CmsCardTemplate = {
      ...template,
      slots: { children: [{ id: 'n1', kind: 'nested_card', relationField: 'articles', cardTemplateUid: 'article-card', layout: 'list' }] },
    }
    render(<RecursiveCard doc={cyclic} template={tpl} templatesByUid={new Map([[tpl.uid, tpl]])} />)
    expect(screen.getByText('doc-1')).toBeTruthy()
  })
})
