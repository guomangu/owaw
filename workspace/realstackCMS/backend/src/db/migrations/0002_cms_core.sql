CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. Sites (Multi-site natif)
CREATE TABLE IF NOT EXISTS cms_sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL,
  name text NOT NULL,
  domain text,
  default_locale text NOT NULL DEFAULT 'fr',
  locales jsonb NOT NULL DEFAULT '["fr"]'::jsonb,
  theme_tokens jsonb NOT NULL DEFAULT '{}'::jsonb,
  navigation jsonb NOT NULL DEFAULT '[]'::jsonb,
  seo_defaults jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS cms_sites_slug_active_idx
  ON cms_sites (slug) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS cms_sites_domain_active_idx
  ON cms_sites (domain) WHERE domain IS NOT NULL AND deleted_at IS NULL;

-- 2. Types d'entit\u00e9s (Bundles Drupal / Collection & Single Types Strapi)
CREATE TABLE IF NOT EXISTS cms_entity_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES cms_sites(id),
  uid text NOT NULL,
  display_name text NOT NULL,
  singular_name text NOT NULL,
  plural_name text NOT NULL,
  kind text NOT NULL DEFAULT 'collection' CHECK (kind IN ('collection', 'single')),
  icon text NOT NULL DEFAULT 'layers',
  description text,
  slug_field text,
  has_geo boolean NOT NULL DEFAULT false,
  draft_and_publish boolean NOT NULL DEFAULT true,
  i18n_enabled boolean NOT NULL DEFAULT false,
  default_card_uid text,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS cms_entity_types_site_uid_idx
  ON cms_entity_types (site_id, uid) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS cms_entity_types_site_idx ON cms_entity_types (site_id);

-- 3. D\u00e9finition des champs et relations
CREATE TABLE IF NOT EXISTS cms_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type_id uuid NOT NULL REFERENCES cms_entity_types(id),
  name text NOT NULL,
  label text NOT NULL,
  field_type text NOT NULL CHECK (field_type IN (
    'string', 'text', 'richtext', 'number', 'integer', 'boolean',
    'date', 'datetime', 'email', 'url', 'slug', 'enum',
    'media', 'geo_point', 'relation', 'json', 'computed'
  )),
  required boolean NOT NULL DEFAULT false,
  unique_value boolean NOT NULL DEFAULT false,
  indexed boolean NOT NULL DEFAULT false,
  searchable boolean NOT NULL DEFAULT true,
  localized boolean NOT NULL DEFAULT false,
  default_value jsonb,
  validation_rules jsonb NOT NULL DEFAULT '{}'::jsonb,
  relation_config jsonb,
  ui_hints jsonb NOT NULL DEFAULT '{}'::jsonb,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS cms_fields_entity_name_idx
  ON cms_fields (entity_type_id, name);
CREATE INDEX IF NOT EXISTS cms_fields_entity_pos_idx
  ON cms_fields (entity_type_id, position);

-- 4. Documents (Instances d'entit\u00e9s)
CREATE TABLE IF NOT EXISTS cms_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES cms_sites(id),
  entity_type_id uuid NOT NULL REFERENCES cms_entity_types(id),
  entity_uid text NOT NULL,
  slug text,
  locale text NOT NULL DEFAULT 'fr',
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'review', 'scheduled', 'published', 'archived')),
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  search_text text NOT NULL DEFAULT '',
  search_vector tsvector,
  latitude double precision,
  longitude double precision,
  geom geometry(Point, 4326),
  external_source text,
  external_id text,
  author_id uuid,
  published_at timestamptz,
  scheduled_at timestamptz,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS cms_docs_logical_locale_idx
  ON cms_documents (site_id, entity_uid, document_id, locale) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS cms_docs_slug_locale_idx
  ON cms_documents (site_id, entity_uid, slug, locale)
  WHERE slug IS NOT NULL AND deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS cms_docs_external_idx
  ON cms_documents (site_id, entity_uid, external_source, external_id)
  WHERE external_source IS NOT NULL AND external_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS cms_docs_list_idx
  ON cms_documents (site_id, entity_uid, status, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS cms_docs_data_gin_idx
  ON cms_documents USING gin (data jsonb_path_ops);
CREATE INDEX IF NOT EXISTS cms_docs_search_gin_idx
  ON cms_documents USING gin (search_vector);
CREATE INDEX IF NOT EXISTS cms_docs_search_trgm_idx
  ON cms_documents USING gin (search_text gin_trgm_ops);
CREATE INDEX IF NOT EXISTS cms_docs_geom_gist_idx
  ON cms_documents USING gist (geom);

-- 5. Graphe de relations typ\u00e9es (1-1, 1-N, N-1, N-N, auto-r\u00e9f\u00e9rentiel)
CREATE TABLE IF NOT EXISTS cms_document_relations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES cms_sites(id),
  source_doc_id uuid NOT NULL REFERENCES cms_documents(id),
  source_entity_uid text NOT NULL,
  field_name text NOT NULL,
  target_doc_id uuid NOT NULL REFERENCES cms_documents(id),
  target_entity_uid text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS cms_doc_rel_unique_idx
  ON cms_document_relations (source_doc_id, field_name, target_doc_id);
CREATE INDEX IF NOT EXISTS cms_doc_rel_source_idx
  ON cms_document_relations (source_doc_id, field_name, position);
CREATE INDEX IF NOT EXISTS cms_doc_rel_target_idx
  ON cms_document_relations (target_doc_id, field_name);

-- 6. R\u00e9visions immuables (Historique & Rollback)
CREATE TABLE IF NOT EXISTS cms_document_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doc_row_id uuid NOT NULL REFERENCES cms_documents(id),
  version integer NOT NULL,
  status text NOT NULL,
  data jsonb NOT NULL,
  relations_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  actor_type text NOT NULL DEFAULT 'user' CHECK (actor_type IN ('user', 'ai', 'harvester', 'system')),
  actor_id text,
  change_summary text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS cms_doc_rev_version_idx
  ON cms_document_revisions (doc_row_id, version);
CREATE INDEX IF NOT EXISTS cms_doc_rev_recent_idx
  ON cms_document_revisions (doc_row_id, created_at DESC);

-- 7. M\u00e9diath\u00e8que
CREATE TABLE IF NOT EXISTS cms_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES cms_sites(id),
  filename text NOT NULL,
  mime_type text NOT NULL,
  size_bytes integer NOT NULL,
  storage_key text NOT NULL,
  url text NOT NULL,
  width integer,
  height integer,
  focal_x double precision NOT NULL DEFAULT 0.5,
  focal_y double precision NOT NULL DEFAULT 0.5,
  blurhash text,
  alt_text text NOT NULL DEFAULT '',
  variants jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS cms_media_storage_key_idx ON cms_media (storage_key);
CREATE INDEX IF NOT EXISTS cms_media_site_idx ON cms_media (site_id, created_at DESC) WHERE deleted_at IS NULL;
