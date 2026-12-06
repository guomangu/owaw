-- Chantier 8 (i18n) : chaîne de fallback explicite par locale sur cms_sites
-- ex: {"fr-CH": "fr", "de-CH": "de"} ; default_locale reste le repli final.
ALTER TABLE cms_sites ADD COLUMN IF NOT EXISTS locale_fallback jsonb NOT NULL DEFAULT '{}'::jsonb;
