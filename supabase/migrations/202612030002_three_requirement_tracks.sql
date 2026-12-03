-- ============================================================================
-- Three Requirement Tracks: Undergrad Electee, Grad Electee, Active Member
-- + profiles.electee_level ('undergrad' | 'grad')
-- ============================================================================

-- 1) Add electee_level to public.profiles (defaults to 'undergrad')
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS electee_level text NOT NULL DEFAULT 'undergrad';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_electee_level_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_electee_level_check
      CHECK (electee_level IN ('undergrad', 'grad'));
  END IF;
END $$;

-- 2) Expand requirement_categories.track check constraint to support 3 tracks
DO $$
DECLARE
  c record;
BEGIN
  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.requirement_categories'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%track%'
  LOOP
    EXECUTE format('ALTER TABLE public.requirement_categories DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

-- Migrate legacy 'electee' rows to 'electee_undergrad'
UPDATE public.requirement_categories
SET track = 'electee_undergrad'
WHERE track = 'electee';

-- Add the new 3-track CHECK constraint
ALTER TABLE public.requirement_categories
  ADD CONSTRAINT requirement_categories_track_check
  CHECK (track IN ('electee_undergrad', 'electee_grad', 'active_member'));

-- Seed 'electee_grad' categories by cloning existing 'electee_undergrad' categories
-- for any semester that does not yet have 'electee_grad' rows.
INSERT INTO public.requirement_categories (
  semester_id,
  track,
  slug,
  name,
  description,
  unit,
  target_value,
  sort_order
)
SELECT
  rc.semester_id,
  'electee_grad' AS track,
  rc.slug,
  rc.name,
  rc.description,
  rc.unit,
  rc.target_value,
  rc.sort_order
FROM public.requirement_categories rc
WHERE rc.track = 'electee_undergrad'
  AND NOT EXISTS (
    SELECT 1
    FROM public.requirement_categories existing
    WHERE existing.semester_id = rc.semester_id
      AND existing.track = 'electee_grad'
  );
