-- Additive migration: Cross-track multi-requirement events + sub-requirement rollup & feature hooks
-- Allows an event to credit one or more requirement slugs across all tracks (e.g., "service" for electees, actives, and awards)
-- and allows sub-requirements (e.g., tutoring, db_cafe) to roll up into a parent requirement (e.g., service)
-- while unlocking Tutoring or dB Cafe page functionality via feature_hook.

ALTER TABLE public.requirement_categories
  ADD COLUMN IF NOT EXISTS parent_slug text,
  ADD COLUMN IF NOT EXISTS feature_hook text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'requirement_categories_feature_hook_check'
  ) THEN
    ALTER TABLE public.requirement_categories
      ADD CONSTRAINT requirement_categories_feature_hook_check
      CHECK (feature_hook IS NULL OR feature_hook IN ('tutoring', 'db_cafe'));
  END IF;
END $$;

-- Sensible backfill for existing tutoring / dB Cafe categories
UPDATE public.requirement_categories
SET parent_slug = 'service'
WHERE parent_slug IS NULL
  AND slug IN ('tutoring', 'db_cafe', 'tutoring_db');

UPDATE public.requirement_categories
SET feature_hook = 'tutoring'
WHERE feature_hook IS NULL
  AND slug = 'tutoring';

UPDATE public.requirement_categories
SET feature_hook = 'db_cafe'
WHERE feature_hook IS NULL
  AND slug = 'db_cafe';

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS requirement_category_slugs text[] NOT NULL DEFAULT '{}';

-- Backfill requirement_category_slugs from existing single requirement_category_id
UPDATE public.events e
SET requirement_category_slugs = ARRAY[rc.slug]
FROM public.requirement_categories rc
WHERE e.requirement_category_id = rc.id
  AND cardinality(e.requirement_category_slugs) = 0;

CREATE INDEX IF NOT EXISTS events_requirement_category_slugs_gin_idx
  ON public.events USING gin (requirement_category_slugs);
