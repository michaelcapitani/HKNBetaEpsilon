# Phase 1 Handoff — Public Website, Core Semester Schema & Admin CMS

- **Branch:** `phase-1-public-cms`
- **Repository:** [michaelcapitani/HKNBetaEpsilon](https://github.com/michaelcapitani/HKNBetaEpsilon)
- **Supabase Project:** `hkn-beta-epsilon` (`ref: uqrxewnkrbddcjwhqjjg`, region `us-east-2`, org `HKN`)
- **Completed:** 2026-12-02

---

## What Shipped

### Core Database Migration (`supabase/migrations/`)
- `supabase/migrations/202612020002_phase1_public_cms_and_semesters.sql`:
  - Adds non-exposed `private.can_edit_content()` `SECURITY DEFINER` helper (`SET search_path = ''`) verifying `is_admin OR can_edit_content`.
  - Creates and seeds canonical **`public.semesters`** (`f2026` Fall 2026 active, `w2027` Winter 2027 upcoming) and **`public.requirement_categories`** (Electee & Active Member tracks) so Phases 1, 3, 4, and 5 share one canonical schema from day one.
  - Creates and seeds **`public.site_content`** (12 Markdown CMS slugs across Home, Services, Requirements, Companies), **`public.leadership_entries`**, **`public.sponsors`**, **`public.impact_metrics`**, and **`public.chapter_awards`**.
  - Enables RLS on every public table (public `SELECT`, authenticated `private.can_edit_content()` writes) and provisions the `public-assets` Supabase Storage bucket (5 MB limit; JPEG/PNG/WebP/SVG) for officer headshots and sponsor logos.

### Public Routes Wired to Live CMS (`src/app/`)
- `/` — Home page wired to `site_content`, `impact_metrics`, `chapter_awards`, `sponsors`, and active semester.
- `/services` — Student Services & Resources (Free EECS Peer Tutoring, dB Cafe, Review Sessions & Bylaws).
- `/requirements` — Requirements Hub + `/requirements/invitation`, `/requirements/electing`, and `/requirements/active-member` (CMS Markdown + live active-semester `requirement_categories` ledger).
- `/leadership` — Executive Board, Committee Chairs, and Faculty Advisors with headshots/monograms, 1-line role descriptions, and emails.
- `/companies` — Corporate engagement options, Opt-In Résumé Book callout, tiered Sponsor Logo Wall (`Platinum`, `Gold`, `Silver`, `Bronze`), and corporate inquiry CTA.
- Updated `SiteHeader` navigation to link directly to `/services`, `/requirements`, `/leadership`, `/companies`, and `/admin`.

### Zero-Code Admin CMS (`src/app/admin/`)
- `/admin` — Admin Overview with quick navigation and permission status.
- `/admin/content` — Split-screen Markdown editor with live rendered preview (and mobile Write/Preview toggle) for all 12 CMS slugs.
- `/admin/leadership` — CRUD manager for Executive Board, Committee Chairs, and Faculty Advisors with direct headshot upload to Supabase Storage.
- `/admin/sponsors` — CRUD manager for tiered corporate sponsors with direct logo upload to Supabase Storage.
- Added XSS-safe, zero-dependency Markdown AST parser & React renderer (`src/lib/cms/markdown.ts`, `src/components/ui/markdown-content.tsx`) with unit tests (`src/lib/cms/markdown.test.ts`).

---

## One-Step Cloud Action Needed for Live CMS Persistence
Run `supabase/migrations/202612020002_phase1_public_cms_and_semesters.sql` in the [Supabase SQL Editor](https://supabase.com/dashboard/project/uqrxewnkrbddcjwhqjjg/sql/new). *(Public pages render canonical defaults cleanly even before running the SQL; applying it enables live saving & image uploads in `/admin/content`, `/admin/leadership`, and `/admin/sponsors`.)*

---

## Verification Results
- [x] `npm run typecheck` (`tsc --noEmit`) — passed with 0 errors
- [x] `npm run lint` (`eslint .`) — passed with 0 warnings/errors
- [x] `npm run test` (`vitest run`) — 9/9 tests passed (`policy.test.ts` + `markdown.test.ts`)
- [x] `npm run build` (`next build`) — all Phase 1 public and admin routes compiled cleanly offline

---

## Exact Entry Points for Phase 2 (`branch: phase-2-roles-directory`)
- Tables already live & ready: `public.profiles`, `public.allowed_emails`, `public.semesters`, `public.requirement_categories`.
- Expand `profiles` + strict RLS policies for two-layer roles & granular flags, build `/admin/members` (CSV bulk importer defaulting `open_to_contact = false`, electee pre-approval/queue, permission toggles), `/onboarding`, `/profile`, and `/members` (segmented directory + focus-trapped Profile Drawer).
