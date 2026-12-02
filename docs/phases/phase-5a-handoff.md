# Phase 5A Handoff — Opt-In Corporate Résumé Book & Recruiter Share Links

- **Branch:** `phase-5a-resume-book`
- **Status:** Implemented & verified locally (TypeScript, ESLint, Vitest 17/17, Production Build). Ready for Supabase migration `0006` execution and merge to `main`.

---

## 1. What Was Built

### Private Storage Bucket, Tables & Recruiter RPCs
- **Migration:** [`supabase/migrations/202612020006_phase5a_resume_book.sql`](../../supabase/migrations/202612020006_phase5a_resume_book.sql)
  - Created private Storage bucket `resumes` (`public = false`, PDF-only, 5 MB limit) with Storage RLS policies allowing members to manage only `<auth_user_id>/...` and resume managers (`private.can_manage_resumes()`) to read all PDFs.
  - Created `public.member_resumes` (explicit `opted_in` boolean, `seeking_type`, `focus_areas`, optional `gpa_display`) and `public.recruiter_share_links` (`token` UUID, `company_name`, `expires_at`, `revoked_at`, optional major/seeking filters) with RLS enabled.
  - Added token-authorized `SECURITY DEFINER` RPCs `get_recruiter_link_meta(p_token)` and `get_recruiter_resume_book(p_token)` so zero-login recruiters only see active, non-revoked links and explicitly opted-in HKN members.

### Zero-Dependency ZIP Builder & Streaming APIs
- [`src/lib/resumes/zip.ts`](../../src/lib/resumes/zip.ts) & [`src/lib/resumes/zip.test.ts`](../../src/lib/resumes/zip.test.ts): Standard PKZIP (STORE) archive builder with CRC-32 and duplicate filename deduplication.
- [`src/app/api/resumes/download/route.ts`](../../src/app/api/resumes/download/route.ts): Streams individual PDFs for owners, resume managers, or valid recruiter tokens.
- [`src/app/api/resumes/zip/route.ts`](../../src/app/api/resumes/zip/route.ts): Streams filtered `HKN-Beta-Epsilon-Resumes.zip` packets for officers or valid recruiter tokens.
- [`src/lib/supabase/admin.ts`](../../src/lib/supabase/admin.ts): Server-only service role client helper (`SUPABASE_SERVICE_ROLE_KEY`) used strictly for zero-login recruiter PDF/ZIP streaming from the private `resumes` bucket after token verification.

### Member Upload, Admin Share Console & Recruiter Portal
- `/profile` ([`resume-upload-card.tsx`](../../src/components/profile/resume-upload-card.tsx), [`resume-actions.ts`](../../src/app/profile/resume-actions.ts)): Private PDF upload/replace/delete, seeking role selector, focus areas, optional GPA, and explicit Corporate Résumé Book opt-in toggle.
- `/admin/resumes` ([`page.tsx`](../../src/app/admin/resumes/page.tsx), [`resumes-console.tsx`](../../src/components/admin/resumes-console.tsx), [`actions.ts`](../../src/app/admin/resumes/actions.ts)): Generate expiring (7/14/30/90 day) recruiter links, copy `/recruiter/[token]` URLs, revoke links instantly, filter opted-in résumés, and download ZIP packets.
- `/recruiter/[token]` ([`page.tsx`](../../src/app/recruiter/[token]/page.tsx), [`recruiter-portal-client.tsx`](../../src/components/resumes/recruiter-portal-client.tsx)): Branded, zero-login sponsor portal with instant search, Major / Seeking / Grad Term filters, individual PDF downloads, and filtered ZIP download.

---

## 2. Live Supabase & Env Setup
1. **Run Migration `0006`:** Open the [Supabase SQL Editor](https://supabase.com/dashboard/project/uqrxewnkrbddcjwhqjjg/sql/new) and run [`supabase/migrations/202612020006_phase5a_resume_book.sql`](../../supabase/migrations/202612020006_phase5a_resume_book.sql).
2. **Optional (Required for zero-login recruiter PDF/ZIP downloads):** Add `SUPABASE_SERVICE_ROLE_KEY` (from Supabase Project Settings → API Keys → `service_role` / secret key) to `.env.local` and Vercel Production Environment Variables. Officer/member downloads already work without it via authenticated Storage RLS.

---

## 3. Verification Gates
- `npm run typecheck`: Passed (0 errors)
- `npm run lint`: Passed (0 warnings/errors)
- `npm run test`: Passed (17/17 tests across 6 suites)
- `npm run build`: Passed (33 routes built cleanly)
