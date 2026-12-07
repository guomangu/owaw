import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { generateOpenApi } from '../src/cms/ai/openapi-generator.js'
import type { EntityTypeDef } from '../src/cms/registry/registry.types.js'

describe('generateOpenApi (OpenAPI 3.1 complet)', () => {
  it('expose les routes système et génère les schémas JSON par entité', () => {
    const entities: EntityTypeDef[] = [
      {
        id: 'e1',
        siteId: 's1',
        uid: 'article',
        displayName: 'Article',
        singularName: 'article',
        pluralName: 'articles',
        kind: 'collection',
        fields: [
          { name: 'title', label: 'Titre', fieldType: 'string', required: true, searchable: true, indexed: false, unique: false, localized: false },
          { name: 'body', label: 'Contenu', fieldType: 'richtext', required: false, searchable: true, indexed: false, unique: false, localized: false },
          { name: 'author', label: 'Auteur', fieldType: 'relation', required: true, searchable: false, indexed: false, unique: false, localized: false },
        ],
      },
    ]

    const spec = generateOpenApi('demo', entities)
    assert.equal(spec.openapi, '3.1.0')
    assert.equal(spec.info.title, 'RealStack CMS — demo')
    assert.ok('/api/v1/auth/status' in spec.paths)
    assert.ok('/api/v1/admin/sites/{siteSlug}/views' in spec.paths)
    assert.ok('/api/v1/cms/{siteSlug}/{entityUid}/semantic' in spec.paths)
    assert.ok('/api/v1/plugins' in spec.paths)
    assert.ok('/health/ready' in spec.paths)
    for (const path of [
      '/api/v1/render/{siteSlug}/surveys/{slug}/respond',
      '/api/v1/admin/sites/{siteSlug}/surveys/{id}/stats',
      '/api/v1/render/{siteSlug}/vault/{token}/access',
      '/api/v1/admin/sites/{siteSlug}/classifieds/inquiries',
      '/api/v1/admin/sites/{siteSlug}/certificates/{id}/revoke',
    ]) assert.ok(path in spec.paths, `missing OpenAPI path ${path}`)

    const schema = spec.components.schemas.Data_article as { required: string[]; properties: Record<string, { type?: string }> }
    assert.deepEqual(schema.required, ['title'])
    assert.equal(schema.properties.title.type, 'string')
    assert.equal(schema.properties.body.type, 'object')
  })
})
