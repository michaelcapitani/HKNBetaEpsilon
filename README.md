# IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter — Website Planning & Handoff Package

> **Status:** Planning finalized — ready to begin **Phase 0** when released. No application code or cloud accounts have been created yet.

This folder contains the complete, self-contained planning, design system, visual prototype, and AI-agent handoff package for rebuilding **`https://hkn.eecs.umich.edu/`**. Anyone (human officer or AI coding agent) can pick up from here and start executing cleanly at **Phase 0** or any subsequent phase boundary.

---

## Quick Links & Key Resources

| Resource | Location / Link | Purpose |
|---|---|---|
| **AI Agent Briefing** | [`AGENTS.md`](./AGENTS.md) | Give this file first to any AI agent (Antigravity, Claude Code, Cursor, Codex, etc.) along with a phase prompt. |
| **Full Implementation Plan** | [`docs/IMPLEMENTATION_PLAN.md`](./docs/IMPLEMENTATION_PLAN.md) | Complete architecture, PostgreSQL schema, RLS permissions matrix, sitemap tree, and test plan. |
| **Brand, Mobile & A11y Spec** | [`docs/DESIGN_SYSTEM.md`](./docs/DESIGN_SYSTEM.md) | IEEE-HKN (20-EA-337) + UMich VSO rules, Light/Dark color tokens, typography, and WCAG 2.1 AA+ rules. |
| **Phased Roadmap & Handoff Guide** | [`docs/PHASES_AND_HANDOFF.md`](./docs/PHASES_AND_HANDOFF.md) | Phase 0–6 execution plan (with parallel 5A/5B tracks), PR exit gates, and phase handoff template. |
| **Interactive Visual Mockup** | [`docs/visual-mockup-v3.html`](./docs/visual-mockup-v3.html) | Clickable Desktop & Mobile (390px) Light/Dark prototype (Home, Directory, Events, My Progress). |
| **GitHub Repository** | [michaelcapitani/HKNBetaEpsilon](https://github.com/michaelcapitani/HKNBetaEpsilon) | Source control, PR previews, GitHub Issues, and phase handoff history. |
| **Editable Figma Design File** | [IEEE-HKN Beta Epsilon — Website Design Concept](https://www.figma.com/design/Y2dfhxR99uO0SrDXtOxJoo) | 19 bound IEEE-HKN + UMich color variables, 4 reusable components, and 4 verified Desktop/Mobile screens. |
| **Notion Master Plan Hub** | [IEEE-HKN Beta Epsilon Website — Master Plan & Handoff Hub](https://app.notion.com/p/42a29523a2258198b4fff6d24e321e73) | Shared Notion reference for picking up in any new chat or sharing with officers/advisors. |

---

## Locked Architectural Decisions (At a Glance)

- **Domain & Hosting:** `https://hkn.eecs.umich.edu/` pointed via EECS DCO DNS (`CNAME`) to **Vercel** (auto-deploy + live PR preview URLs from GitHub org `HKNBetaEpsilon`).
- **Stack:** **Next.js (App Router, TypeScript)** + **Tailwind CSS + shadcn/ui + `next-themes`** + **Supabase (PostgreSQL + Google Auth + Storage + Row-Level Security)**.
- **Content Editing (Zero-Code Transitions):** In-site Admin Markdown CMS (Home, Student Services, Requirements, Companies/Sponsors, Legacy Stats/Awards, Leadership) so future officers never need to touch code for routine updates.
- **Sign-In & Onboarding:** Google OAuth allowing all `@umich.edu` accounts + Admin-allowlisted non-`@umich.edu` emails (alumni/advisors). Existing members bulk-imported via CSV defaulting to **Do Not Contact** (`open_to_contact = false`) and auto-claimed on login; new Electees pre-approved by email and routed through **Guided Profile Onboarding**.
- **Two-Layer Roles:** Membership Status (`Guest`, `@umich.edu`, `Electee`, `Active Member`, `Inactive Member`, `Alumni`) separated from stackable Positions (`Officer`, `Advisor` failsafe, `Admin`) and Admin-assignable granular permission flags (`can_create_events`, `can_approve_any_attendance`, `can_edit_content`, `can_manage_members`, `can_manage_elections`, `can_manage_resumes`).
- **Events & Calendar:** Multi-shift events with live capacity bars + waitlists, one-click **Add to Google Calendar** + `.ics` download + personal subscribable iCal feed (`/api/calendar/[token].ics`, zero Google OAuth verification overhead), and creator attendance approval with Walk-in add, optional QR check-in code, and **per-person / bulk credit overrides** (e.g., `5.0 → 6.0` service hours).
- **Activity Tracking:** Semester-configurable Requirement Engine (Hours, Counts, Manual Checklists like Dues/Interview) with **dual-stage Approved + Signed-Up Projected progress bars**, ad-hoc officer credits, and chapter-wide CSV export.
- **Member Services (Parallel Phase 5 Tracks):**
  - **5A — Opt-In Résumé Book:** Private Supabase Storage PDFs + officer-generated expiring/revocable recruiter share links with filters and ZIP download.
  - **5B — Officer Elections:** In-app Election Instances, 2-week Nominations Board with **HKN Google Apps Script email webhook** (swappable `sendEmail()` helper) alerting nominees to Accept/Decline on the site, plus optional live in-person Secret Ballot voting with drop-down support.

---

## Pre-Build Checklist (Before Starting Phase 0)

1. Confirm with **EECS DCO** that `hkn.eecs.umich.edu` can use a `CNAME` (or `A` record) pointing to Vercel.
2. Confirm shared chapter ownership (`HKNBetaEpsilon` GitHub org + shared HKN officer/advisor Google account) for GitHub, Vercel, Supabase, Google Cloud OAuth, and the nomination Apps Script mailer.
3. Gather official **IEEE-HKN vector/high-res logos** (Black/Navy/White horizontal lock-up, Wheatstone, full-color Crest, Outstanding/Key Chapter badges from `brand-experience.ieee.org`) and 3–5 original chapter photos.
4. Recommended Antigravity plugins for implementation: **Supabase**, **Vercel**, and **Figma** (already connected).

---

## How to Pick Up in a New Chat or Hand Off to Collaborators

1. Open this folder (`hkn-website-plan/`) as the active workspace (or push it into a new repo in `HKNBetaEpsilon`).
2. Read [`AGENTS.md`](./AGENTS.md) (or tell your AI agent: *"Read `AGENTS.md` and `docs/PHASES_AND_HANDOFF.md`, then execute Phase X"*).
3. Follow the **Branch + PR per Phase** workflow so every phase produces a live Vercel Preview URL and a `/docs/phases/phase-N-handoff.md` file for the next contributor.
