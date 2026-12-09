# AI Agent Briefing — IEEE-HKN Beta Epsilon Website

> **For any AI coding agent working in this repository:** Read this file before modifying code, schemas, or UI. Detailed UI and database guardrails live in scoped rule files ([`src/components/AGENTS.md`](./src/components/AGENTS.md) and [`supabase/AGENTS.md`](./supabase/AGENTS.md)).

## 1. Project & Current State
- **Project:** Official website and member/officer portal for **IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter** at the University of Michigan (`https://hkn.eecs.umich.edu/`).
- **Current State:** Core platform shipped through **Phases 0–11** plus post-launch modules (Admin Markdown CMS, Directory & Roles, Multi-Shift Events + iCal feeds, 3-Track Activity/Requirement Engine + PDF submissions, Opt-In Résumé Book, Secret-Ballot Elections, Polls, Tutoring, dB Cafe POS/Inventory, Photocomp, Awards & Professor of the Year archive, IEEE-HKN Nationals Chapter Operations Hub, and SEO/OG cards).
- **Reference Docs:**
  - Technical Blueprint & Schema: `docs/IMPLEMENTATION_PLAN.md`
  - Brand, Visual, Responsive & Accessibility Spec: `docs/DESIGN_SYSTEM.md`
  - Officer Handoff & Operations: `docs/OFFICER_TRANSITION_RUNBOOK.md` and `docs/phases/`
  - Editable Figma File: `https://www.figma.com/design/Y2dfhxR99uO0SrDXtOxJoo`

## 2. Locked Tech Stack & Architecture
- **Framework & Hosting:** Next.js 15 (App Router, TypeScript), React 19, Tailwind CSS v4, `next-themes`, `@vercel/analytics`, `@vercel/speed-insights`, deployed on **Vercel** (`vercel.json` weekly keepalive cron at `/api/cron/keepalive`).
- **Backend:** **Supabase** (`@supabase/ssr`, `@supabase/supabase-js`) — PostgreSQL with Row-Level Security (RLS), Google OAuth (`@umich.edu` + admin-allowlisted external emails), and Storage.
- **Calendar Sync:** Pre-filled Google Calendar URLs + `.ics` downloads + tokenized subscribable `/api/calendar/[token].ics` feed. **Do NOT request Google Calendar OAuth write scopes** (avoids annual Google App Verification).
- **Outgoing Emails:** Lightweight HKN Google Apps Script mailer webhook abstracted behind a single `sendEmail()` helper.
- **Testing:** Vitest (`vitest run`), ESLint, and `tsc --noEmit`.

## 3. Non-Negotiable Rules
1. **Brand & Legal Compliance:**
   - **UMich VSO Policy:** NEVER use the Block M, official U-M seal, standalone slab-serif "M", or *Victors* font. Identify the chapter as a **Voluntary Student Organization (VSO)** at the University of Michigan.
   - **IEEE-HKN Identity (`20-EA-337`):** Always hyphenate **`IEEE-Eta Kappa Nu`** on first reference and **`IEEE-HKN`** thereafter (always include `IEEE-`). Never distort, recolor, crop, or add drop shadows to official IEEE-HKN logos or the Crest.
2. **Security, Privacy & Longevity:**
   - Enforce all role and visibility rules via **PostgreSQL RLS**—never rely on frontend hiding alone.
   - Never prefix server secrets (`SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `HKN_MAILER_WEBHOOK_*`) with `NEXT_PUBLIC_`.
   - Keep private/authenticated routes (`noindex, nofollow`) excluded from `robots.ts` and `sitemap.ts`; only public pages belong in the sitemap.
   - Keep routine copy, leadership, awards, sponsors, and requirements editable via the **Admin CMS** so future officers never need code changes for semester transitions.
   - Use static image/icon assets (`public/`, `src/app/icon.png`, `src/app/apple-icon.png`) rather than runtime `fs.readFileSync` in serverless/edge routes.

## 4. Verification Gate (Before Committing or Opening a PR)
1. Run `npm run typecheck && npm run lint && npm run test` (and `npm run build` for route/metadata/SSR changes).
2. For UI changes, verify **Desktop (`1440px`) + Mobile (`390px`)** in **Light & Dark** modes (zero horizontal scroll, `>= 44×44px` touch targets, keyboard Tab navigation, WCAG 2.1 AA+ contrast).
3. For schema or policy changes, add an additive migration in `supabase/migrations/` and verify both `anon` and `authenticated` RLS behavior.
