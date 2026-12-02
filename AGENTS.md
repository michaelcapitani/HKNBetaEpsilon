# AI Agent Briefing — IEEE-HKN Beta Epsilon Website

> **For any AI coding or design agent picking up this project:** Read this file completely before modifying code, schemas, or UI. Every architectural, brand, accessibility, and workflow decision below has already been approved by the project lead.

## 1. Mission & Current State
- **Project:** Official website and member/officer portal for **IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter** at the University of Michigan (`https://hkn.eecs.umich.edu/`).
- **Primary Audiences:** Michigan EECS students (prospective, electees, active members, alumni), corporate recruiters/sponsors, and the broader IEEE community.
- **Current Phase:** Planning complete (`v1.0` blueprint locked). Ready to begin **Phase 0** once the user instructs you to start.
- **Authoritative Docs in This Package:**
  - Technical Blueprint & Schema: `docs/IMPLEMENTATION_PLAN.md`
  - Brand, Visual, Responsive & Accessibility Spec: `docs/DESIGN_SYSTEM.md`
  - Phased Execution & Handoff Protocol: `docs/PHASES_AND_HANDOFF.md`
  - Interactive Prototype Reference: `docs/visual-mockup-v3.html`
  - Editable Figma File: `https://www.figma.com/design/Y2dfhxR99uO0SrDXtOxJoo`

---

## 2. Hard Constraints (Do Not Violate)

### Tech Stack (Locked)
- **Framework:** Next.js (App Router, TypeScript), deployed on **Vercel** via GitHub PR preview pipeline.
- **UI:** Tailwind CSS + shadcn/ui + `next-themes` (Light & Dark mode).
- **Backend:** **Supabase** (PostgreSQL + Row-Level Security + Google Auth via `@supabase/ssr` + Storage).
- **Calendar Sync:** Pre-filled one-click Google Calendar URLs + `.ics` download + tokenized subscribable `/api/calendar/[token].ics` feed. **Do NOT request Google Calendar OAuth write scopes** (avoids annual Google App Verification overhead).
- **Outgoing Nomination Emails:** Lightweight HKN Google Apps Script mailer webhook abstracted behind a single `sendEmail()` helper (so Resend can be swapped in later in 1 file).

### Brand & Legal Compliance (Non-Negotiable)
1. **University of Michigan VSO Policy (`brand.umich.edu`):**
   - **NEVER** use the Block M, official U-M seal, standalone slab-serif "M", proprietary *Victors* font, or any lock-up implying official institutional endorsement.
   - Always identify the chapter clearly as a **Voluntary Student Organization (VSO)** at the University of Michigan.
2. **IEEE-HKN Identity Guidelines (`20-EA-337`):**
   - Always hyphenate: **`IEEE-Eta Kappa Nu`** on first reference, **`IEEE-HKN`** thereafter; always include `IEEE-`.
   - Use **Option 6 Chapter Lock-Up** (IEEE-HKN horizontal logo separated by a vertical rule `|` from `Beta Epsilon Chapter`), switching to the white logo on dark backgrounds (min `100px` wide, `>= ½x` clear space).
   - Never distort, rotate, recolor, add drop shadows to, or crop the Wheatstone, primary logo, or full-color Crest (min `50px`, `>= ¼x` clear space).
   - Use the **IEEE-HKN Triple Diamond** unrotated at `25%–50%` opacity; on dark navy backgrounds reverse ONLY the navy diamond to white (p. 16). Use the **45°/135° IEEE Wedge** sparingly (p. 17).

### Visual Craft, Mobile & Accessibility Rules
- **Architectural Editorial IEEE Direction (Avoid AI-Template Defaults):** Sharp `0px–2px` corners, pure open Light (`#FFFFFF`) and Dark Navy (`#071629`) canvases separated by `1px` hairline rules, underline tabs, unboxed tabular schedules/ledgers, bold full-bleed IEEE-HKN Navy (`#002855`) hero & footer bands. **Do NOT wrap every section in rounded gray `rounded-xl bg-gray-50` cards.**
- **Brand-Aligned Palette:** Keep UI colors grounded in official IEEE-HKN + UMich specs (Navy `#002855`, Gold `#FFC72C` / accessible `#8A5D00`, IEEE Blue `#00629B`, Process Cyan `#44C8F5`, Scarlet `#BA0C2F` / `#F06A78`). Minimize generic off-brand emerald green (not a rigid ban, just stay cohesive with the brand palette).
- **Desktop + Mobile First-Class:** Full-width desktop layout (`1280px–1440px+`) AND zero-overflow mobile layout (`390px`) with a `>= 44×44px` accessible Mobile Navigation Drawer, `>= 44×44px` touch targets, and stacked card rows replacing wide tables below `md`.
- **WCAG 2.1 AA+:** `>= 4.5:1` contrast for text in both Light & Dark modes, visible `3px` `:focus-visible` rings, semantic landmarks, `role="dialog"` / `role="progressbar"` ARIA attributes, `prefers-reduced-motion`, and explicit icon + text labels (never color alone).

### Data, Security & Longevity Rules
- **Row-Level Security (RLS)** must enforce all role visibility rules in PostgreSQL—never rely on frontend hiding alone.
- **CSV Imported Profiles** MUST default to `open_to_contact = false` (*Do Not Contact*).
- **Event Attendance Overrides:** Every `event_signups` row supports an `awarded_credits` numeric override (editable per-person or in bulk by the event creator or an officer with `can_approve_any_attendance`).
- **True Secret Ballot (Phase 5B):** `election_voter_receipts` and `election_ballots` MUST have zero foreign-key or user-ID link between them.
- **Longevity:** All routine text, requirements, services, sponsors, awards, and leadership are editable in-app via the Admin CMS; Advisors have failsafe recovery access; Phase 6 includes a weekly Supabase keepalive health-check cron and `/docs/OFFICER_TRANSITION_RUNBOOK.md`.

---

## 3. Collaboration & Phase Handoff Protocol

- **Branch per Phase:** `phase-0-foundation`, `phase-1-public-cms`, `phase-2-roles-directory`, `phase-3-events-calendar`, `phase-4-activity-tracking`, `phase-5a-resume-book`, `phase-5b-elections`, `phase-6-launch`.
- **Mandatory Per-Phase Exit Gate:** Before opening a PR or handing off, verify:
  1. `npm run typecheck && npm run lint && npm run test` pass.
  2. Desktop (`1440px`) + Mobile (`390px`) visual check in Light & Dark modes (zero horizontal scroll, `44px` targets).
  3. Keyboard Tab navigation + WCAG AA+ contrast check.
  4. Write/update `/docs/phases/phase-N-handoff.md` documenting shipped routes, Supabase migrations, env vars, known caveats, and exact next-phase entry points.

---

## 4. Copy-Paste Starter Prompts for Any AI Agent

### Starting Phase 0
> "Read `AGENTS.md`, `docs/DESIGN_SYSTEM.md`, and `docs/PHASES_AND_HANDOFF.md`. We are starting **Phase 0 (`phase-0-foundation`)** for the IEEE-HKN Beta Epsilon website. Walk me through any account/env setup needed first, then scaffold the Next.js + Tailwind + Supabase SSR repo, base `@umich.edu` Google Auth + bootstrap Admin gate, and the reusable Architectural IEEE UI Primitive Kit synced with the Figma file. Stop after completing the Phase 0 exit gate and writing `docs/phases/phase-0-handoff.md`."

### Picking Up Any Later Phase (Example: Phase 3, 5A, or 5B)
> "Read `AGENTS.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/PHASES_AND_HANDOFF.md`, and the previous phase handoff doc in `docs/phases/`. Create branch `phase-X-...`, implement all deliverables for Phase X following the Architectural IEEE design system and RLS rules, run the full automated + Desktop/Mobile Light/Dark a11y exit gate, and write `docs/phases/phase-X-handoff.md`."
