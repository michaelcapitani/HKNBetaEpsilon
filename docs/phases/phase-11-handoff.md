# Phase 11 Handoff — SEO+, Branded Social Cards, `sitemap.ts`, `robots.ts` & JSON-LD

- **Branch:** `phase-11-seo-social`
- **Status:** Complete & Verified
- **Database Migrations:** None required

## Summary of Changes

1. **Shared SEO & Site URL Helpers (`src/lib/seo/site-url.ts`)**
   - Added `getSiteUrl()` reading `NEXT_PUBLIC_SITE_URL` (trailing slashes stripped, URL-validated) with automatic fallback to `https://hkn.eecs.umich.edu`.
   - Exported `PUBLIC_SITEMAP_ROUTES`, `DISALLOWED_CRAWL_PATHS`, and `buildOrganizationJsonLd()` (Schema.org `EducationalOrganization` for IEEE-Eta Kappa Nu Beta Epsilon Chapter at the University of Michigan, EECS Building, Ann Arbor, MI).
2. **Crawler Directives & Dynamic Sitemap (`src/app/robots.ts`, `src/app/sitemap.ts`)**
   - `/robots.txt` allows `/` and disallows `/admin`, `/api`, `/auth`, `/members`, `/profile`, `/onboarding`, `/progress`, `/elections`, `/recruiter`, `/login`, and `/dev`, pointing crawlers to `${siteUrl}/sitemap.xml`.
   - `/sitemap.xml` lists all 9 public pages (`/`, `/services`, `/requirements`, `/requirements/invitation`, `/requirements/electing`, `/requirements/active-member`, `/events`, `/leadership`, `/companies`) with `lastModified`, `changeFrequency`, and `priority`.
3. **Branded OpenGraph & Twitter Share Cards (`src/lib/seo/social-card.tsx`, `src/app/opengraph-image.tsx`, `src/app/twitter-image.tsx`)**
   - Built deterministic, offline-safe `1200x630` PNG share cards in Architectural Editorial IEEE styling (`#002855` Navy canvas, 3-color `#FFC72C` / `#00629B` / `#BA0C2F` top accent bar, unrotated Triple Diamond mark, `IEEE-Eta Kappa Nu · Beta Epsilon Chapter` lockup, and `hkn.eecs.umich.edu` footer strip).
4. **Root Metadata, Schema.org JSON-LD & Skip-Link Layering (`src/app/layout.tsx`)**
   - Added `metadataBase`, canonical `/`, keywords, `openGraph`, `twitter` (`summary_large_image`), and `robots` directives.
   - Injected `<script type="application/ld+json">` with `EducationalOrganization` structured data.
   - Bumped the skip-to-content link from `focus:z-50` to `focus:z-[60]` so it always paints above `z-50` overlays.
5. **Clean `<title>` Templates & Private Route `noindex` Enforcement**
   - Removed the duplicated ` · IEEE-HKN Beta Epsilon` suffix from all 7 public pages (`/services`, `/requirements`, `/requirements/invitation`, `/requirements/electing`, `/requirements/active-member`, `/leadership`, `/companies`) and added canonical alternates and missing descriptions.
   - Added public SEO metadata to `/events` and dynamic `generateMetadata()` to `/events/[id]` (public events emit title/description/canonical/OG; non-public events emit `noindex, nofollow`).
   - Added `robots: { index: false, follow: false }` via `src/app/admin/layout.tsx` (covering all 11 `/admin/*` pages), `src/app/login/layout.tsx`, and directly on `/members`, `/profile`, `/onboarding`, `/progress`, `/elections`, `/recruiter/[token]`, and `/dev/ui`.

## Verification
- `npm run typecheck` — passed (0 errors)
- `npm run lint` — passed (0 warnings/errors)
- `npm run test` — passed (**28/28** tests across **10** suites, including 4 new tests in `src/lib/seo/seo.test.ts`)
- `npm run build` — passed (**41** routes, including static `/robots.txt`, `/sitemap.xml`, `/opengraph-image`, and `/twitter-image`)
