# Phases 9 & 10 Handoff — Visual Polish, WCAG 2.1 AA+ Accessibility, Privacy & Security Hardening

- **Branch:** `phase-9-10-polish-security`
- **Status:** Built & verified locally (TypeScript, ESLint, Vitest 24/24, Production Build). Ready for Supabase migration `202612030001` execution and merge to `main`.

---

## 1. Phase 10 — Public Data Exposure, Privacy & Security Hardening

### Database & RLS Migration ([`supabase/migrations/202612030001_phase10_privacy_security_hardening.sql`](../../supabase/migrations/202612030001_phase10_privacy_security_hardening.sql))
- **H1 — Check-In Secret Isolation (`public.event_shift_secrets`):** Moved `checkin_code` out of `public.event_shifts` into `public.event_shift_secrets` with strict organizer-only RLS (`private.can_approve_event(event_id)`). Guests and attendees can no longer read check-in codes via PostgREST or the RSC payload.
- **H2 — Personal iCal Token Isolation (`public.profile_calendar_tokens`):** Moved `calendar_feed_token` out of `public.profiles` into owner-only `public.profile_calendar_tokens` (`profile_id = private.current_profile_id()`), and stripped it from `/admin/members` queries so officers/roster viewers never see another member's private feed token.
- **H3 — `qr_checkin_shift()` Guards:** Enforced `is_published` and `visibility = 'hkn_only'` checks inside `qr_checkin_shift()` and updated it to verify against `public.event_shift_secrets`.
- **H4 — Election Nomination Hardening:** Replaced broad direct `UPDATE` RLS on `public.election_nominations` with atomic `public.respond_to_nomination()` RPC (preventing cross-position tampering or post-close mutation) and updated `INSERT` RLS to allow self-nomination as `'accepted'`.
- **M1 — `get_shift_counts()` Visibility Filter:** Filtered aggregate shift counts by `is_published` and caller visibility tier so `anon` never learns shift IDs/counts of unpublished or `hkn_only` events.
- **L3 — HKN-Only Résumé Uploads:** Restricted `resumes` Storage bucket & `member_resumes` writes to `private.is_hkn_member()`.
- **L4 — `claim_my_profile()` Claim Guard:** Added `and (auth_user_id is null or auth_user_id = v_uid)` so an already-claimed profile cannot be overwritten.

### Application & HTTP Security Hardening
- **M2 — Fail-Closed Cron (`/api/cron/keepalive`):** Fails closed with `503` if `CRON_SECRET` is unset in production and masks raw database errors.
- **M4 — PDF Magic Bytes & Safe Filenames:** Verified `%PDF-` magic bytes on upload (`src/app/profile/resume-actions.ts`) and sanitized `Content-Disposition` filenames (`src/app/api/resumes/download/route.ts`).
- **M5 — ZIP DoS Cap:** Capped `/api/resumes/zip` at 100 files / 50 MB total per request.
- **L1 — Redirect Sanitizer:** Hardened `sanitizeRedirectPath()` against backslash protocol-relative bypasses (`/\evil.com`) with unit test coverage.
- **L2 — HSTS & Recruiter Referrer Protection:** Added `Strict-Transport-Security` globally and `Referrer-Policy: no-referrer` on `/recruiter/:path*` in `next.config.ts`.
- **L4 — Peer Nomination Email Lookup:** Resolved nominee email server-side via `createServiceRoleClient()` in `nominateMemberAction` so peer nominations reliably send email alerts without exposing emails to the client.

---

## 2. Phase 9 — Visual Polish, Mobile (`390px`) & WCAG 2.1 AA+ Fixes
- **True Keyboard Focus Trapping (`src/lib/a11y/use-focus-trap.ts`):** Wired Tab/Shift+Tab trapping, Escape close, body scroll lock, and trigger focus restoration into all 3 overlays (`Profile Drawer`, `QR Projector Modal`, and `Mobile Nav Drawer`).
- **WCAG 1.4.11 Non-Text Contrast:**
  - Fixed `CapacityBar` 55%–84% fill color from `var(--brand-gold)` to `var(--status-pending)` (`#8a5d00` in Light = 5.76:1; `#ffc72c` in Dark = 10.25:1).
  - Added `--border-input` (`#64748b`, `>= 3.4:1` in Light & Dark) for form controls globally in `src/app/globals.css`.
- **Responsive Desktop & Mobile (`390px`) Polish:**
  - Switched desktop header nav from `md:flex` to `lg:flex` (`gap-4 xl:gap-5`), added `aria-current="page"`, and truncated long uniqname pills (`max-w-[140px]`).
  - Converted `AdminSubnav` to a clean single-row scrollable tab rail on `390px`.
  - Raised all mobile interactive targets to `>= 44×44px` (`DropDownPicker`, `Record Winner`, QR Projector modal sizing).
  - Eliminated double horizontal padding on `/profile`, fixed iCal feed URL overflow on `390px`, added `scope="col"` and missing `aria-label`s on admin forms, and replaced the stale `"Live RSVP in Phase 3"` homepage badge with a live `Open RSVP →` link to `/events`.

---

## 3. Live Supabase Action Required (30 seconds)
1. Open the [Supabase SQL Editor](https://supabase.com/dashboard/project/uqrxewnkrbddcjwhqjjg/sql/new).
2. Paste and run [`supabase/migrations/202612030001_phase10_privacy_security_hardening.sql`](../../supabase/migrations/202612030001_phase10_privacy_security_hardening.sql).

## 4. Remaining Phase
- **Phase 11 (`phase-11-seo-social`):** SEO+, Branded OpenGraph/Twitter Share Cards, `sitemap.ts`, `robots.ts`, clean non-duplicated `<title>` metadata, and JSON-LD Organization markup.
