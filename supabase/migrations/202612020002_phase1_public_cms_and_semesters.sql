-- Phase 1 Migration: Core Semesters, Requirement Categories & Public Admin CMS
-- IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter
-- Run in Supabase SQL Editor: https://supabase.com/dashboard/project/uqrxewnkrbddcjwhqjjg/sql/new

-- 1. Non-exposed helper for CMS write authorization
CREATE OR REPLACE FUNCTION private.can_edit_content()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.auth_user_id = (SELECT auth.uid())
      AND (p.is_admin = true OR p.can_edit_content = true)
  );
$$;

REVOKE ALL ON FUNCTION private.can_edit_content() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.can_edit_content() TO authenticated;

-- 2. Semesters (canonical table shared by Phases 1, 3, 4, 5)
CREATE TABLE IF NOT EXISTS public.semesters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS semesters_single_active_idx
  ON public.semesters (is_active)
  WHERE is_active = true;

ALTER TABLE public.semesters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read semesters" ON public.semesters;
CREATE POLICY "Public can read semesters"
  ON public.semesters FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Content editors can insert semesters" ON public.semesters;
CREATE POLICY "Content editors can insert semesters"
  ON public.semesters FOR INSERT
  TO authenticated
  WITH CHECK (private.can_edit_content());

DROP POLICY IF EXISTS "Content editors can update semesters" ON public.semesters;
CREATE POLICY "Content editors can update semesters"
  ON public.semesters FOR UPDATE
  TO authenticated
  USING (private.can_edit_content())
  WITH CHECK (private.can_edit_content());

DROP POLICY IF EXISTS "Content editors can delete semesters" ON public.semesters;
CREATE POLICY "Content editors can delete semesters"
  ON public.semesters FOR DELETE
  TO authenticated
  USING (private.can_edit_content());

-- 3. Requirement Categories (canonical table shared by Phases 1, 3, 4)
CREATE TABLE IF NOT EXISTS public.requirement_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  semester_id uuid NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  track text NOT NULL CHECK (track IN ('electee', 'active_member')),
  slug text NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  unit text NOT NULL DEFAULT 'hours' CHECK (unit IN ('hours', 'events', 'points')),
  target_value numeric(6,2) NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (semester_id, track, slug)
);

CREATE INDEX IF NOT EXISTS requirement_categories_semester_track_idx
  ON public.requirement_categories (semester_id, track, sort_order);

ALTER TABLE public.requirement_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read requirement categories" ON public.requirement_categories;
CREATE POLICY "Public can read requirement categories"
  ON public.requirement_categories FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Content editors can insert requirement categories" ON public.requirement_categories;
CREATE POLICY "Content editors can insert requirement categories"
  ON public.requirement_categories FOR INSERT
  TO authenticated
  WITH CHECK (private.can_edit_content());

DROP POLICY IF EXISTS "Content editors can update requirement categories" ON public.requirement_categories;
CREATE POLICY "Content editors can update requirement categories"
  ON public.requirement_categories FOR UPDATE
  TO authenticated
  USING (private.can_edit_content())
  WITH CHECK (private.can_edit_content());

DROP POLICY IF EXISTS "Content editors can delete requirement categories" ON public.requirement_categories;
CREATE POLICY "Content editors can delete requirement categories"
  ON public.requirement_categories FOR DELETE
  TO authenticated
  USING (private.can_edit_content());

-- 4. Site Content (Markdown CMS)
CREATE TABLE IF NOT EXISTS public.site_content (
  slug text PRIMARY KEY,
  title text NOT NULL,
  section_group text NOT NULL CHECK (section_group IN ('home', 'services', 'requirements', 'companies')),
  eyebrow text NOT NULL DEFAULT '',
  body_md text NOT NULL DEFAULT '',
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read site content" ON public.site_content;
CREATE POLICY "Public can read site content"
  ON public.site_content FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Content editors can insert site content" ON public.site_content;
CREATE POLICY "Content editors can insert site content"
  ON public.site_content FOR INSERT
  TO authenticated
  WITH CHECK (private.can_edit_content());

DROP POLICY IF EXISTS "Content editors can update site content" ON public.site_content;
CREATE POLICY "Content editors can update site content"
  ON public.site_content FOR UPDATE
  TO authenticated
  USING (private.can_edit_content())
  WITH CHECK (private.can_edit_content());

DROP POLICY IF EXISTS "Content editors can delete site content" ON public.site_content;
CREATE POLICY "Content editors can delete site content"
  ON public.site_content FOR DELETE
  TO authenticated
  USING (private.can_edit_content());

-- 5. Leadership Entries
CREATE TABLE IF NOT EXISTS public.leadership_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  role_title text NOT NULL,
  role_group text NOT NULL CHECK (role_group IN ('executive_board', 'committee_chairs', 'faculty_advisors')),
  role_description text NOT NULL DEFAULT '',
  email text,
  photo_url text,
  semester_id uuid REFERENCES public.semesters(id) ON DELETE SET NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS leadership_entries_group_order_idx
  ON public.leadership_entries (role_group, sort_order);

ALTER TABLE public.leadership_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read leadership entries" ON public.leadership_entries;
CREATE POLICY "Public can read leadership entries"
  ON public.leadership_entries FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Content editors can insert leadership entries" ON public.leadership_entries;
CREATE POLICY "Content editors can insert leadership entries"
  ON public.leadership_entries FOR INSERT
  TO authenticated
  WITH CHECK (private.can_edit_content());

DROP POLICY IF EXISTS "Content editors can update leadership entries" ON public.leadership_entries;
CREATE POLICY "Content editors can update leadership entries"
  ON public.leadership_entries FOR UPDATE
  TO authenticated
  USING (private.can_edit_content())
  WITH CHECK (private.can_edit_content());

DROP POLICY IF EXISTS "Content editors can delete leadership entries" ON public.leadership_entries;
CREATE POLICY "Content editors can delete leadership entries"
  ON public.leadership_entries FOR DELETE
  TO authenticated
  USING (private.can_edit_content());

-- 6. Corporate Sponsors
CREATE TABLE IF NOT EXISTS public.sponsors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  tier text NOT NULL CHECK (tier IN ('platinum', 'gold', 'silver', 'bronze')),
  logo_url text,
  website_url text,
  description text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sponsors_tier_order_idx
  ON public.sponsors (tier, sort_order);

ALTER TABLE public.sponsors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read sponsors" ON public.sponsors;
CREATE POLICY "Public can read sponsors"
  ON public.sponsors FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Content editors can insert sponsors" ON public.sponsors;
CREATE POLICY "Content editors can insert sponsors"
  ON public.sponsors FOR INSERT
  TO authenticated
  WITH CHECK (private.can_edit_content());

DROP POLICY IF EXISTS "Content editors can update sponsors" ON public.sponsors;
CREATE POLICY "Content editors can update sponsors"
  ON public.sponsors FOR UPDATE
  TO authenticated
  USING (private.can_edit_content())
  WITH CHECK (private.can_edit_content());

DROP POLICY IF EXISTS "Content editors can delete sponsors" ON public.sponsors;
CREATE POLICY "Content editors can delete sponsors"
  ON public.sponsors FOR DELETE
  TO authenticated
  USING (private.can_edit_content());

-- 7. Impact Metrics & Chapter Awards (Homepage Legacy Strip)
CREATE TABLE IF NOT EXISTS public.impact_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  value text NOT NULL,
  detail text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.impact_metrics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read impact metrics" ON public.impact_metrics;
CREATE POLICY "Public can read impact metrics"
  ON public.impact_metrics FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Content editors can manage impact metrics" ON public.impact_metrics;
CREATE POLICY "Content editors can manage impact metrics"
  ON public.impact_metrics FOR ALL
  TO authenticated
  USING (private.can_edit_content())
  WITH CHECK (private.can_edit_content());

CREATE TABLE IF NOT EXISTS public.chapter_awards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  award_year text NOT NULL,
  category text NOT NULL DEFAULT 'outstanding_chapter' CHECK (category IN ('outstanding_chapter', 'key_chapter', 'other')),
  description text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.chapter_awards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read chapter awards" ON public.chapter_awards;
CREATE POLICY "Public can read chapter awards"
  ON public.chapter_awards FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Content editors can manage chapter awards" ON public.chapter_awards;
CREATE POLICY "Content editors can manage chapter awards"
  ON public.chapter_awards FOR ALL
  TO authenticated
  USING (private.can_edit_content())
  WITH CHECK (private.can_edit_content());

-- 8. Public Storage Bucket for Leadership Headshots, Sponsor Logos & Chapter Photos
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'public-assets',
  'public-assets',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public can view public-assets" ON storage.objects;
CREATE POLICY "Public can view public-assets"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'public-assets');

DROP POLICY IF EXISTS "Content editors can upload public-assets" ON storage.objects;
CREATE POLICY "Content editors can upload public-assets"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'public-assets' AND private.can_edit_content());

DROP POLICY IF EXISTS "Content editors can update public-assets" ON storage.objects;
CREATE POLICY "Content editors can update public-assets"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'public-assets' AND private.can_edit_content())
  WITH CHECK (bucket_id = 'public-assets' AND private.can_edit_content());

DROP POLICY IF EXISTS "Content editors can delete public-assets" ON storage.objects;
CREATE POLICY "Content editors can delete public-assets"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'public-assets' AND private.can_edit_content());

-- 9. Idempotent Seed Data
INSERT INTO public.semesters (slug, name, starts_on, ends_on, is_active)
VALUES
  ('f2026', 'Fall 2026', '2026-08-31', '2026-12-18', true),
  ('w2027', 'Winter 2027', '2027-01-06', '2027-04-29', false)
ON CONFLICT (slug) DO NOTHING;

DO $$
DECLARE
  active_sem_id uuid;
BEGIN
  SELECT id INTO active_sem_id FROM public.semesters WHERE slug = 'f2026' LIMIT 1;

  IF active_sem_id IS NOT NULL THEN
    INSERT INTO public.requirement_categories (semester_id, track, slug, name, description, unit, target_value, sort_order)
    VALUES
      (active_sem_id, 'electee', 'service', 'Community & Chapter Service', 'Outreach, K-12 STEM demos, lab cleanup, and EECS community service shifts.', 'hours', 10.00, 1),
      (active_sem_id, 'electee', 'tutoring_db', 'Tutoring & dB Cafe Shifts', 'Staffing the dB Cafe lounge or tutoring core EECS coursework.', 'hours', 4.00, 2),
      (active_sem_id, 'electee', 'social', 'Chapter Social Events', 'Electee-active mixers, game nights, and study breaks.', 'events', 2.00, 3),
      (active_sem_id, 'electee', 'professional', 'Professional & Corporate Events', 'Tech talks, resume reviews, and engineering leadership panels.', 'events', 2.00, 4),
      (active_sem_id, 'electee', 'meetings', 'General Meetings & Initiation', 'Mandatory electee info session, general meetings, and formal initiation.', 'events', 3.00, 5),
      (active_sem_id, 'active_member', 'service', 'Service & Outreach', 'Ongoing chapter service, tutoring, or review session staffing.', 'hours', 6.00, 1),
      (active_sem_id, 'active_member', 'social', 'Chapter Community Events', 'Mentoring electees and attending chapter social events.', 'events', 2.00, 2),
      (active_sem_id, 'active_member', 'meetings', 'General Meetings & Elections', 'Participating in chapter governance and semester officer elections.', 'events', 2.00, 3)
    ON CONFLICT (semester_id, track, slug) DO NOTHING;
  END IF;
END $$;

INSERT INTO public.site_content (slug, title, section_group, eyebrow, body_md)
VALUES
  (
    'home_hero',
    'IEEE-Eta Kappa Nu · Beta Epsilon Chapter',
    'home',
    'University of Michigan · Est. 1941',
    'The Beta Epsilon Chapter of **IEEE-Eta Kappa Nu (IEEE-HKN)** recognizes scholarship, character, and attitude among Electrical Engineering, Computer Engineering, and Computer Science students at the University of Michigan.'
  ),
  (
    'home_about',
    'Scholarship, Character, and Attitude in Michigan EECS',
    'home',
    'Who We Are',
    'Founded in Ann Arbor in 1941, IEEE-HKN Beta Epsilon connects top-performing undergraduate and graduate EECS students through peer tutoring, the student-run dB Cafe, community outreach, and direct industry partnerships.'
  ),
  (
    'home_pillars',
    'Three Pillars of IEEE-HKN',
    'home',
    'Our Mission',
    '- **Scholarship:** Recognizing academic excellence in Electrical Engineering, Computer Engineering, and Computer Science.\n- **Character:** Upholding integrity, service to fellow students, and ethical engineering leadership.\n- **Attitude:** Fostering a welcoming, collaborative community across North Campus.'
  ),
  (
    'services_overview',
    'Serving the Michigan EECS Community',
    'services',
    'Student Services',
    'Every semester, IEEE-HKN Beta Epsilon members dedicate hundreds of hours to free academic support, affordable North Campus study fuel, and exam review sessions open to all Michigan EECS students.'
  ),
  (
    'services_tutoring',
    'Free EECS Peer Tutoring',
    'services',
    'Academic Support',
    'Drop-in peer tutoring is hosted in the **EECS Building** throughout the semester for core courses including **EECS 203, 215, 216, 270, 280, 281, 311, 312, and 370**.\n\n- No appointment required during posted office hours\n- Staffed by IEEE-HKN electees and active members who have excelled in the courses\n- Check the Events calendar for expanded pre-midterm review blocks'
  ),
  (
    'services_db_cafe',
    'The dB Cafe',
    'services',
    'North Campus Lounge',
    'Located in the **EECS Building**, the student-run **dB Cafe** offers coffee, tea, snacks, and quick meals at student-friendly prices between lectures and lab sections.\n\nAll proceeds directly fund IEEE-HKN Beta Epsilon student services, outreach kits, and chapter scholarships.'
  ),
  (
    'services_bylaws',
    'Review Sessions & Chapter Bylaws',
    'services',
    'Governance & Resources',
    'Before major exams, IEEE-HKN officers organize focused review sessions and study guides for foundational EECS classes.\n\nAs a Voluntary Student Organization at the University of Michigan, Beta Epsilon operates under our published chapter constitution and bylaws, reviewed annually by the Executive Board and Faculty Advisors.'
  ),
  (
    'req_invitation',
    'Invitation Eligibility',
    'requirements',
    'Step 01 · Invitation',
    'Invitations to elect into **IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon** are extended at the beginning of each Fall and Winter semester based on official academic standing verified with the College of Engineering and LSA.\n\n- **Juniors (EE, CE, CS):** Top quarter (25%) of the class\n- **Seniors (EE, CE, CS):** Top third (33%) of the class\n- **Graduate Students (ECE / CSE):** Strong graduate academic standing in an eligible EECS program\n\nEligible students receive an official invitation email at their `@umich.edu` address with instructions to attend the semester Electee Information Session.'
  ),
  (
    'req_electing',
    'Electing Requirements',
    'requirements',
    'Step 02 · Electing',
    'Invited candidates complete one semester of service, community, and professional engagement to be initiated as lifelong members of **IEEE-HKN**.\n\nIn addition to the semester credit targets below, electees complete:\n- Electee Information Session & Officer Interview\n- One-time national IEEE-HKN & chapter initiation dues\n- Formal Induction & Initiation Ceremony'
  ),
  (
    'req_active',
    'Active Member Standing',
    'requirements',
    'Step 03 · Active Standing',
    'Initiated members maintain **Active Member** status each semester to vote in officer elections, hold leadership positions, and qualify for active-member recognition.\n\nActive requirements balance light service commitment with mentoring the incoming electee class.'
  ),
  (
    'companies_overview',
    'Partner With Michigan EECS Top Talent',
    'companies',
    'Corporate Relations',
    '**IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon** connects engineering leaders and recruiters directly with high-achieving Electrical Engineering, Computer Engineering, and Computer Science students at the University of Michigan.\n\n### Engagement Opportunities\n- **Tech Talks & Engineering Deep Dives:** Host a focused evening session with EECS students on hardware, embedded systems, AI/ML, or distributed systems.\n- **Recruiting Info Sessions & Coffee Chats:** Meet electees and active members ahead of campus career fairs.\n- **Opt-In Chapter Résumé Book:** Receive curated, expiring recruiter access to filter and download résumés from members actively seeking internships and full-time roles.\n- **Annual Sponsorship Tiers:** Support student tutoring, K-12 STEM outreach, and the dB Cafe while featuring your brand on our Sponsor Wall.'
  ),
  (
    'companies_faq',
    'Corporate Inquiries & Contact',
    'companies',
    'Get In Touch',
    'Interested in hosting a tech talk, sponsoring Beta Epsilon, or requesting access to this semester''s **Opt-In Résumé Book**?\n\nReach our Corporate Relations team directly at **hkn-officers@umich.edu**. We typically respond within two business days with current semester availability and sponsorship packages.'
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.impact_metrics (label, value, detail, sort_order)
SELECT v.label, v.value, v.detail, v.sort_order
FROM (
  VALUES
    ('Chapter Founded', '1941', 'Beta Epsilon at U-M', 1),
    ('Active Members & Electees', '140+', 'EE, CE & CS Scholars', 2),
    ('Annual Service Hours', '2,400+', 'Tutoring & STEM Outreach', 3),
    ('EECS Courses Tutored', '18', 'Core & Upper-Level EECS', 4)
) AS v(label, value, detail, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.impact_metrics);

INSERT INTO public.chapter_awards (title, award_year, category, description, sort_order)
SELECT v.title, v.award_year, v.category, v.description, v.sort_order
FROM (
  VALUES
    ('IEEE-HKN Outstanding Chapter Award', '2024–2025', 'outstanding_chapter', 'Recognized by IEEE-Eta Kappa Nu for excellence in chapter administration, student services, and community outreach.', 1),
    ('IEEE-HKN Key Chapter Recognition', '2023–2024', 'key_chapter', 'Honored for sustained membership engagement, active leadership transitions, and academic impact.', 2)
) AS v(title, award_year, category, description, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.chapter_awards);

INSERT INTO public.leadership_entries (full_name, role_title, role_group, role_description, email, sort_order)
SELECT v.full_name, v.role_title, v.role_group, v.role_description, v.email, v.sort_order
FROM (
  VALUES
    ('Chapter President', 'President', 'executive_board', 'Leads chapter vision, coordinates the Executive Board, and represents Beta Epsilon with IEEE-HKN headquarters and EECS.', 'hkn-officers@umich.edu', 1),
    ('Vice President', 'Vice President', 'executive_board', 'Oversees electee onboarding, requirement tracking, and initiation logistics each semester.', 'hkn-officers@umich.edu', 2),
    ('Treasurer', 'Treasurer', 'executive_board', 'Manages chapter finances, dB Cafe operations budget, dues, and corporate sponsorships.', 'hkn-officers@umich.edu', 3),
    ('Secretary', 'Secretary', 'executive_board', 'Maintains chapter records, meeting minutes, official membership reporting, and communications.', 'hkn-officers@umich.edu', 4),
    ('Corporate Relations Chair', 'Corporate Relations Chair', 'committee_chairs', 'Coordinates tech talks, recruiter partnerships, sponsor tiers, and the opt-in Résumé Book.', 'hkn-officers@umich.edu', 1),
    ('Service & Outreach Chair', 'Service & Outreach Chair', 'committee_chairs', 'Organizes EECS tutoring schedules, K-12 STEM outreach events, and community service shifts.', 'hkn-officers@umich.edu', 2),
    ('dB Cafe Operations Chair', 'dB Cafe Chair', 'committee_chairs', 'Directs daily operations, inventory, and student staffing for the North Campus dB Cafe.', 'hkn-officers@umich.edu', 3),
    ('Webmaster & Systems Chair', 'Webmaster', 'committee_chairs', 'Maintains the chapter web portal, authentication systems, and officer transition tooling.', 'hkn-officers@umich.edu', 4),
    ('EECS Faculty Advisor', 'Faculty Advisor', 'faculty_advisors', 'Provides institutional continuity, faculty mentorship, and administrative oversight for Beta Epsilon.', 'hkn-officers@umich.edu', 1)
) AS v(full_name, role_title, role_group, role_description, email, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.leadership_entries);

INSERT INTO public.sponsors (name, tier, website_url, description, sort_order)
SELECT v.name, v.tier, v.website_url, v.description, v.sort_order
FROM (
  VALUES
    ('Become a Platinum Partner', 'platinum', 'mailto:hkn-officers@umich.edu', 'Premier visibility across Beta Epsilon events, tech talks, and the opt-in Résumé Book.', 1),
    ('Become a Gold Partner', 'gold', 'mailto:hkn-officers@umich.edu', 'Featured sponsor wall recognition and dedicated campus recruiting engagement.', 1),
    ('Become a Silver Partner', 'silver', 'mailto:hkn-officers@umich.edu', 'Direct support for free EECS tutoring, review sessions, and STEM outreach.', 1)
) AS v(name, tier, website_url, description, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.sponsors);
