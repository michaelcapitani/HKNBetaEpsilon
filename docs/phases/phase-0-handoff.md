# Phase 0 Handoff — Accounts, UI Primitive Kit & Base `@umich.edu` Auth

- **Branch:** `phase-0-foundation`
- **Repository:** [michaelcapitani/HKNBetaEpsilon](https://github.com/michaelcapitani/HKNBetaEpsilon)
- **Supabase Project:** `hkn-beta-epsilon` (`ref: uqrxewnkrbddcjwhqjjg`, region `us-east-2`, org `HKN`)
- **Figma Design Reference:** [IEEE-HKN Beta Epsilon — Website Design Concept](https://www.figma.com/design/Y2dfhxR99uO0SrDXtOxJoo)
- **Completed:** 2026-12-02

---

## What Shipped

### App Scaffold & Routes
- Next.js `15.5.29` (App Router, TypeScript strict mode) + Tailwind CSS v4 + `next-themes` + `@supabase/ssr` + Vitest + ESLint.
- Self-hosted official brand fonts (`@fontsource/open-sans`, `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono`, `@fontsource/source-serif-4`) — builds 100% offline and serves directly from Vercel CDN with zero Google Fonts latency.
- Routes implemented:
  - `/` — Architectural IEEE Home shell (Navy hero + Triple Diamond backdrop, 4-col / 2×2 Legacy strip, Campus Impact + Upcoming Schedule preview, Corporate band, 45° IEEE Wedge VSO footer).
  - `/login` — Minimal `@umich.edu` Google sign-in card with error handling for unauthorized non-`@umich.edu` accounts.
  - `/auth/callback` — OAuth code exchange + `claim_my_profile()` RPC enforcing `@umich.edu` OR `allowed_emails` allowlist + auto-claiming pre-seeded profiles.
  - `/auth/signout` — Clean POST sign-out route.
  - `/admin` — Edge-protected (`/src/middleware.ts`) + profile-checked Bootstrap Admin shell ready for Phase 1–5 admin modules.
  - `/dev/ui` — Dev-only UI Primitive Kit showcase (`404` in production builds).

### Reusable Architectural IEEE UI Primitive Kit (`src/components/`)
- `ui/brand-accent-rule.tsx` — Top 3-color IEEE-HKN brand rule (Navy/Gold/Scarlet).
- `ui/chapter-lockup.tsx` — Official IEEE-HKN Option 6 Chapter Lock-Up (`IEEE-Eta Kappa Nu | Beta Epsilon`).
- `ui/triple-diamond.tsx` — Unrotated IEEE-HKN Triple Diamond SVG (auto-reverses navy diamond to white on dark navy per PDF p. 16).
- `ui/status-label.tsx` — Accessible icon + uppercase mono status indicator (`approved`, `pending`, `alert`, `neutral`).
- `ui/capacity-bar.tsx` — Shift/event capacity bar (`7 / 10 FILLED`, `10 / 10 FULL`) with `role="progressbar"`.
- `ui/dual-progress-bar.tsx` — Dual-stage Approved (solid IEEE Blue/Cyan) + Signed-Up Projected (striped IEEE Gold) requirement progress bar.
- `ui/hairline-section.tsx` — `HairlineSection` + `ResponsiveLedger` (auto-stacks tabular rows on mobile with zero horizontal overflow).
- `layout/site-header.tsx`, `layout/theme-toggle.tsx`, `layout/wedge-footer.tsx` — Full-width desktop underline navbar + `>= 44×44px` accessible Mobile Navigation Drawer (`Escape` close, `aria-expanded`) + VSO footer with `"Report a Bug"` GitHub Issue link.

### Database Migration & Security (`supabase/migrations/`)
- `supabase/migrations/202612020001_phase0_auth_bootstrap.sql`:
  - Creates `private` schema (non-exposed), `public.membership_status` enum, `public.allowed_emails`, and `public.profiles`.
  - Enables RLS on all public tables with `TO authenticated` + `(select auth.uid())` policies.
  - Adds `private.guard_profile_privileged_columns()` trigger preventing self-escalation of roles/permissions without recursive RLS.
  - Adds authenticated-only `public.claim_my_profile()` RPC enforcing `@umich.edu` or allowlist + auto-claim.
  - Seeds `mcap@umich.edu` in `allowed_emails` with `grant_admin = true`.

### Collaboration & CI Scaffolding
- `.github/workflows/ci.yml` (`typecheck`, `lint`, `test`, `build` on every PR)
- `.github/ISSUE_TEMPLATE/bug_report.md`, `.github/pull_request_template.md`, `CONTRIBUTING.md`, `.env.example`
- `docs/EECS_DCO_DNS_EMAIL.md` — Ready-to-send inquiry email to EECS DCO for `hkn.eecs.umich.edu`.

---

## Remaining Manual Cloud Setup Steps (5 Minutes Total)

1. **Apply the Phase 0 SQL migration in Supabase:** Open [Supabase SQL Editor](https://supabase.com/dashboard/project/uqrxewnkrbddcjwhqjjg/sql/new) and run the contents of `supabase/migrations/202612020001_phase0_auth_bootstrap.sql` (Supabase MCP's interactive confirmation wasn't supported by the host client).
2. **Enable Google OAuth in Supabase Auth:** In Supabase Dashboard → *Authentication → Providers → Google*, add your Google Cloud OAuth Client ID & Secret, and set Authorized Redirect URI in Google Cloud Console to `https://uqrxewnkrbddcjwhqjjg.supabase.co/auth/v1/callback`. Add `http://localhost:3000/auth/callback` (and your Vercel preview/prod callback URLs) under Supabase *URL Configuration → Redirect URLs*.
3. **Install Vercel GitHub App & Link Repo:** In Vercel Dashboard (`HKN` team) → *Add New Project*, install the GitHub integration on `michaelcapitani/HKNBetaEpsilon`, import the repo as `hkn-beta-epsilon`, and add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to Vercel Environment Variables.
4. **Email EECS DCO:** Send `docs/EECS_DCO_DNS_EMAIL.md` to confirm `CNAME` DNS pointing for `hkn.eecs.umich.edu`.

---

## Verification Results
- [x] `npm run typecheck` (`tsc --noEmit`) — passed with 0 errors
- [x] `npm run lint` (`eslint .`) — passed with 0 warnings/errors
- [x] `npm run test` (`vitest run`) — 6/6 auth policy tests passed
- [x] `npm run build` (`next build`) — 9/9 routes built cleanly offline (`106 kB` First Load JS)
- [ ] Desktop (`1440px`) & Mobile (`390px`) Light/Dark + Mobile Drawer browser QA (dev server available locally at `http://localhost:3000`, `/login`, `/dev/ui`)

---

## Exact Entry Points for Phase 1 (`branch: phase-1-public-cms`)
- Start from `src/components/ui/` primitives (do not introduce rounded gray default cards—follow `docs/DESIGN_SYSTEM.md`).
- Create migration `0002_phase1_public_cms_and_semesters.sql` defining `semesters`, `requirement_categories` (seeded early for Phases 1, 3, 4, 5!), `site_content`, `leadership_entries`, `sponsors`, `impact_metrics`, and `chapter_awards`.
- Mount `/admin/content`, `/admin/leadership`, and `/admin/sponsors` under the already-protected `src/app/admin/` shell.
