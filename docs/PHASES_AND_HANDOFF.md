# Phased Execution & Collaborator Handoff Guide

This project uses a **Branch + Pull Request per phase** workflow (`phase-0-foundation` → `phase-6-launch`) with automatic **Vercel Preview URLs** on every PR and a mandatory handoff note in `docs/phases/phase-N-handoff.md` at every phase boundary.

---

## Dependency Graph

```mermaid
flowchart LR
    P0["Phase 0: Accounts, UI Kit & Base Auth"] --> P1["Phase 1: Public Site, CMS & Semesters Schema"]
    P1 --> P2["Phase 2: Roles, CSV Import, Onboarding & Directory"]
    P2 --> P3["Phase 3: Multi-Shift Events, Calendar & Overrides"]
    P3 --> P4["Phase 4: Activity Tracking & Officer Matrix"]
    P4 -.->|"Optional Early Launch"| Beta["Core Beta on hkn.eecs.umich.edu"]
    P4 --> P5A["Phase 5A: Opt-In Resume Book (Parallel)"]
    P4 --> P5B["Phase 5B: Officer Elections (Parallel)"]
    P5A --> P6["Phase 6: Security Audit, Launch & Transition Runbook"]
    P5B --> P6
```

---

## Mandatory Per-Phase PR Exit Gate

Every phase PR (Phases 0–6) must pass all 4 checks before merging or handing off:
1. **Automated CI:** `npm run typecheck`, `npm run lint`, and `npm run test` pass with zero errors.
2. **Responsive Check:** Verified at **Desktop (`1440px`)** and **Mobile (`390px`)** in Chrome DevTools—zero horizontal scroll, `>= 44×44px` mobile touch targets.
3. **Theme & Brand Check:** Verified in **Light & Dark modes**—WCAG AA+ contrast (`>= 4.5:1`), icon + text status labels, strict IEEE-HKN & UMich VSO compliance.
4. **Accessibility & Handoff:** Keyboard Tab + Escape drawer walkthrough passes, and `docs/phases/phase-N-handoff.md` is committed.

---

## Phase Summary Table

| Phase | Branch | Core Deliverables | Can Hand Off / Parallelize? |
|---|---|---|---|
| **Phase 0** | `phase-0-foundation` | Shared accounts (GitHub/Vercel/Supabase/Google OAuth), DCO DNS ticket, Next.js + Tailwind + Supabase SSR scaffold, base `@umich.edu` Google Auth + bootstrap Admin gate, Reusable Architectural IEEE UI Primitive Kit + `/dev/ui` + `docs/DESIGN_SYSTEM.md` | Start here |
| **Phase 1** | `phase-1-public-cms` | Core `semesters` & `requirement_categories` tables (seeded early!), `site_content`, `leadership_entries`, `sponsors`, `impact_metrics`, `chapter_awards`; Home, Services, Requirements, Leadership, Companies pages; Admin Markdown CMS (`/admin/content`, `/leadership`, `/sponsors`) | Clean handoff after Phase 0 |
| **Phase 2** | `phase-2-roles-directory` | Full two-layer Roles + Admin-assignable granular permission flags + RLS, CSV bulk importer (default *Do Not Contact*), auto-claim trigger, Electee pre-approval & Guided Onboarding (`/onboarding`), `/profile`, KTP+V1 Segmented Directory (`/members`) + Profile Drawer | Clean handoff after Phase 1 |
| **Phase 3** | `phase-3-events-calendar` | Multi-shift `events`/`event_shifts`/`event_signups` + RLS, List & Month Calendar (`/events`), shift capacity bars + waitlists, One-click Google Calendar + `.ics` + personal subscribable `/api/calendar/[token].ics` feed, mobile-friendly Creator Attendance Approval + Walk-ins + QR check-in + per-person/bulk credit overrides | Clean handoff after Phase 2 |
| **Phase 4** | `phase-4-activity-tracking` | `checklist_items`, `member_checklist_completions`, `manual_credits`, `/admin/semesters`, `/progress` (dual-stage Approved + Signed-Up bars + checklist + ledger), `/admin/progress` (chapter matrix + ad-hoc credits + CSV export). **Optional Core Beta Launch checkpoint!** | Clean handoff after Phase 3 |
| **Phase 5A** | `phase-5a-resume-book` | Private `resumes` Storage bucket + `recruiter_links` + RLS, PDF upload on `/profile` & `/onboarding`, `/admin/resumes` (expiring/revocable share links + ZIP export), `/companies/resumes` (token-gated recruiter portal + filtered ZIP download) | **Parallel with 5B** after Phase 2/4 |
| **Phase 5B** | `phase-5b-elections` | `elections`, `election_positions`, `election_nominations`, unlinked `election_voter_receipts` + anonymous `election_ballots`, HKN Google Apps Script mailer webhook (`sendEmail()`), `/elections` (2-week Nominations Board + Accept/Decline + optional live Secret Ballot with drop-downs), `/admin/elections` | **Parallel with 5A** after Phase 2/4 |
| **Phase 6** | `phase-6-launch` | Full Supabase RLS penetration audit, Chrome DevTools WCAG + LCP/CLS audit, weekly Supabase keepalive cron, `/docs/OFFICER_TRANSITION_RUNBOOK.md`, final `hkn.eecs.umich.edu` DNS cutover & smoke test | Final gate |

---

## Phase Handoff Document Template (`docs/phases/phase-N-handoff.md`)

Copy this template at the end of every phase so the next collaborator (human or AI agent) has full context in 60 seconds:

```markdown
# Phase N Handoff — <Phase Name>

- **Branch / PR:** `phase-N-...` (#PR)
- **Vercel Preview URL:** https://...
- **Completed By:** <Name / Agent> · <Date>

## What Shipped
- Routes added/updated:
- Supabase migrations added:
- Reusable UI components added:

## Environment Variables & External Setup Added
- List any new `.env.local` keys (names only — NEVER secrets!) or Supabase/OAuth dashboard changes.

## Verification Results
- [ ] `npm run typecheck`, `npm run lint`, `npm run test` passed
- [ ] Desktop (1440px) & Mobile (390px) checked (zero overflow, 44px targets)
- [ ] Light & Dark modes + WCAG AA contrast checked
- [ ] Keyboard navigation checked

## Known Edge Cases / Notes for Next Phase
- ...

## Exact Entry Points for Phase N+1
- Key files to start reading:
- Tables/APIs ready to consume:
```
