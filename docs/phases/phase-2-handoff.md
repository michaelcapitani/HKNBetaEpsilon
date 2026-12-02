# Phase 2 Handoff — Two-Layer Roles & Permissions, CSV Import, Electee Onboarding & Tiered Directory

- **Branch:** `phase-2-roles-directory`
- **Status:** Implemented & verified locally (TypeScript, ESLint, Vitest 11/11, Production Build). Ready for Supabase migration `0003` execution and merge to `main`.

---

## 1. What Was Built

### Database Schema, Security & Column-Safe Directory RPC
- **Migration:** [`supabase/migrations/202612020003_phase2_roles_directory.sql`](../../supabase/migrations/202612020003_phase2_roles_directory.sql)
  - Expanded `public.profiles` with directory & onboarding fields: `major`, `grad_term`, `initiation_term`, `bio`, `interests text[]`, `linkedin_url`, `github_url`, `website_url`, `officer_description`.
  - Created `public.electee_requests` (fallback self-request queue with partial unique index enforcing at most one `pending` request per profile) with RLS enabled.
  - Added non-exposed `private` `SECURITY DEFINER` (`SET search_path = ''`) helpers: `private.is_admin()`, `private.can_manage_members()`, `private.is_roster_viewer()`, `private.is_hkn_member()`.
  - Upgraded `private.guard_profile_privileged_columns()` trigger so non-Admin member managers (`can_manage_members = true`) can update `membership_status` and officer metadata without being able to grant/revoke `is_admin`, `is_advisor`, or any `can_*` flags.
  - Added **`public.get_directory_members()` RPC** enforcing tiered visibility strictly at the database boundary:
    - **Guests:** denied (and `/members` redirects to `/login?next=/members`).
    - **`@umich.edu` (`umich_user`):** receives Name, Membership Status, and Officer badge **only** — no email, bio, links, or private fields are returned over the wire.
    - **HKN Members (`electee`, `active_member`, `inactive_member`, `alumni`):** receives full directory profiles; contact fields (`email`, `uniqname`, `linkedin_url`, `github_url`, `website_url`) are returned **only** when `open_to_contact = true` or viewing own profile.
    - **Officers / Advisors / Admins / `can_manage_members`:** full roster and contact visibility.
    - `calendar_feed_token` is never exposed in directory queries.
  - Added Storage RLS policies on `public-assets` allowing authenticated users to upload/update/delete their own headshot under `avatars/<auth_user_id>/...`.

### Two-Layer Auth Policies & CSV Importer
- [`src/lib/auth/policy.ts`](../../src/lib/auth/policy.ts) & [`src/lib/auth/policy.test.ts`](../../src/lib/auth/policy.test.ts): Added `canManageMembers`, `canManageAdminFlags`, `canViewRoster`, `isHknMember`, `needsElecteeOnboarding`, `formatMembershipStatus`, and `sanitizeExternalUrl`.
- [`src/lib/members/csv.ts`](../../src/lib/members/csv.ts) & [`src/lib/members/csv.test.ts`](../../src/lib/members/csv.test.ts): RFC-4180-aware CSV parser with header alias normalization, email validation, deduplication, and strict **`open_to_contact: false`** default on every imported row.

### Admin Members Console (`/admin/members`)
- [`src/app/admin/members/page.tsx`](../../src/app/admin/members/page.tsx), [`src/components/admin/members-console.tsx`](../../src/components/admin/members-console.tsx), [`src/app/admin/members/actions.ts`](../../src/app/admin/members/actions.ts):
  - **Roster & Permissions:** Instant search, status filter, inline expandable editor for Layer 1 (`membership_status`), Layer 2 (`is_officer` + title/description, `is_advisor`, `is_admin`), and all 6 granular `can_*` flags (with Admin-only lock for non-Admin member managers).
  - **Electee Queue & Pre-Approval:** Approve/reject pending `electee_requests` (auto-upgrading to `electee`) + direct bulk email pre-approval (auto-allowlisting non-`@umich.edu` alumni/advisors).
  - **Bulk CSV Import:** File upload or paste with live preview table, validation error list, and strict `Private` default.

### Self-Service Profile & Guided Electee Onboarding (`/profile`, `/onboarding`)
- [`src/app/profile/page.tsx`](../../src/app/profile/page.tsx), [`src/app/onboarding/page.tsx`](../../src/app/onboarding/page.tsx), [`src/components/profile/profile-editor-form.tsx`](../../src/components/profile/profile-editor-form.tsx), [`src/components/profile/electee-request-card.tsx`](../../src/components/profile/electee-request-card.tsx), [`src/app/profile/actions.ts`](../../src/app/profile/actions.ts):
  - Guided onboarding for newly approved electees (`profile_completed = false`), automatically triggered from [`src/app/auth/callback/route.ts`](../../src/app/auth/callback/route.ts).
  - Profile headshot upload (`public-assets/avatars/<uid>/...`), bio, major, graduation/initiation terms, interests, social links, explicit **Open to Contact** opt-in toggle, and **Request Electee Status** fallback form for `umich_user` accounts.

### Tiered Member Directory (`/members`) & Navigation
- [`src/app/members/page.tsx`](../../src/app/members/page.tsx) & [`src/components/directory/member-directory-client.tsx`](../../src/components/directory/member-directory-client.tsx):
  - KTP-style segmented underline tabs (`All`, `Actives`, `Electees`, `Officers`, `Alumni`), V1-style instant search, Initiation Semester / Major / Open-to-Contact filters, accessible `StatusLabel` indicators (`CONTACT` / `PRIVATE`), and an accessible slide-over **Profile Drawer** (`role="dialog" aria-modal="true"`, Escape-key close, focus restoration).
- [`src/components/layout/site-header.tsx`](../../src/components/layout/site-header.tsx): Added `Directory` (`/members`) for signed-in users (hidden from guests) and routed the user pill to `/profile`.

---

## 2. Live Supabase Action Required (30 seconds)
1. Open the Supabase SQL Editor: https://supabase.com/dashboard/project/uqrxewnkrbddcjwhqjjg/sql/new
2. Paste and run [`supabase/migrations/202612020003_phase2_roles_directory.sql`](../../supabase/migrations/202612020003_phase2_roles_directory.sql).

---

## 3. Verification Gates
- `npm run typecheck`: Passed (0 errors)
- `npm run lint`: Passed (0 warnings/errors)
- `npm run test`: Passed (11/11 tests across 3 suites)
- `npm run build`: Passed (21 routes built cleanly)

---

## 4. Next Phase
- **Phase 3 (`branch: phase-3-events-calendar`):** Multi-shift Events, Capacity Bars/Waitlists, Google Calendar/`.ics`/Personal Subscribable iCal Feed, Creator Attendance Approval, Walk-ins, QR Check-in, and Credit Overrides.
