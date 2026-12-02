# IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter Website — Implementation Plan

## Goal Description

Design and build a modern, polished, long-lived web platform for the **IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter** at the University of Michigan (`https://hkn.eecs.umich.edu/`).

Combining the **functional depth** of Michigan engineering honor society portals (like TBP) with the **modern editorial polish and directory UX** of top campus sites (like KTP, V1, SWE, and Michigan Solar Car), the platform serves three audiences:
1. **EECS Students (Prospective, Electees, Active Members, Alumni):** Discover chapter mission, services (tutoring, dB Cafe, review sessions), and requirements; browse leadership and a modern segmented member directory; sign up for single- or multi-shift events with Google Calendar sync; upload opt-in résumés; participate in officer nominations/elections; and track real-time semester progress.
2. **Corporate Partners & Recruiters:** Explore corporate engagement opportunities (tech talks, info sessions, sponsorships), view the tiered sponsor wall, and browse/download the opt-in Member Résumé Book via zero-friction expiring recruiter links.
3. **Officers, Advisors & Admins:** Manage site copy, services, sponsors, awards, and leadership with **zero code** via an in-site Markdown CMS; bulk-import rosters and onboard electees; manage multi-shift events and attendance (with per-person/bulk credit overrides); run nominations/elections; and monitor chapter-wide requirement progress—all engineered for effortless multi-year officer transitions.

---

## User Review Required

> [!IMPORTANT]
> **Pre-Build Checklist (Before/During Phase 0)**
> No code or accounts will be created until you finalize the layout/features and release execution. Ahead of Phase 0, please keep these items on deck:
> 1. **EECS DCO DNS Verification:** Confirm with EECS DCO that `hkn.eecs.umich.edu` can be pointed via a `CNAME` (or `A` record) to Vercel (`cname.vercel-dns.com`). Development and previews will run on `*.vercel.app` until cutover.
> 2. **Shared Org Accounts:** Confirm which shared chapter account(s) (e.g., `HKNBetaEpsilon` GitHub org + shared officer/advisor Google account) should own GitHub, Vercel, Supabase, and Google Cloud OAuth so nothing is tied to a graduating student's personal account.
> 3. **Official Brand Assets:** Official vector/high-res files from IEEE-HKN (`brand-experience.ieee.org`) for the **Primary Horizontal Logo** (black, navy, white), **Wheatstone**, **full-color Crest**, and **Outstanding Chapter / Key Chapter badges**, plus 3–5 copyright-owned chapter photos (per IEEE-HKN p. 18).
> 4. **Nomination Notification Email Transport (Decided):** Use a **lightweight (~20-line) HKN Google Apps Script mailer webhook** owned by the shared HKN `@umich.edu` account (zero EECS DCO DNS setup, native `@umich.edu` deliverability), abstracted behind a single `sendEmail()` helper in Next.js so swapping in **Resend** later is a one-file change.
> 5. **Recommended Antigravity Plugins:** Installing the **Supabase** and **Vercel** plugins before Phase 0 lets us manage Postgres migrations, RLS checks, and Vercel previews directly. (Figma is already connected with the visual blueprint at [IEEE-HKN Beta Epsilon — Website Design Concept](https://www.figma.com/design/Y2dfhxR99uO0SrDXtOxJoo).)

> [!CAUTION]
> **Dual Brand & Trademark Compliance (Non-Negotiable)**
> - **University of Michigan VSO Policy (`brand.umich.edu`):** As a Voluntary Student Organization (VSO), the site **must NOT** use the Block M, U-M official seal, standalone slab-serif "M", proprietary *Victors* font, or any lock-up implying official university endorsement. Michigan Blue & Maize color harmonies and plain-text descriptive references ("Beta Epsilon Chapter at the University of Michigan") are permitted.
> - **IEEE-HKN Identity Guidelines (20-EA-337):** Always hyphenate **IEEE-Eta Kappa Nu** on first reference and **IEEE-HKN** thereafter; always include `IEEE-`; never distort, recolor, rotate, or add drop shadows/containment boxes to the logo or Crest; always display the Crest in full color and in its entirety; maintain minimum widths (`100px` logo, `50px` Wheatstone/Crest) and clear space (`½x` logo/Wheatstone, `¼x` Crest).

---

## Architecture Overview

### Tech Stack
| Layer | Choice | Why |
|---|---|---|
| **Framework** | **Next.js (App Router, TypeScript)** | Fast SSR/RSC public pages, route handlers for iCal feeds & recruiter ZIP exports, strong typing for collaborators. |
| **Styling & UI** | **Tailwind CSS + shadcn/ui + next-themes** | High visual polish, accessible components, full-width desktop + mobile-first responsive layouts, Light & Dark mode. |
| **Hosting & CI/CD** | **Vercel** | Auto-deploys from GitHub `main`, automatic live Preview URLs for every Pull Request, automatic HTTPS/SSL for `hkn.eecs.umich.edu`. |
| **Database, Auth & Storage** | **Supabase (PostgreSQL + Google Auth + Storage)** | Relational SQL for multi-shift events, requirement tracking, secret-ballot elections, and RLS; private Storage buckets for résumés and public buckets for headshots/sponsor logos. |
| **Calendar Sync** | **One-click Google Calendar URLs + `.ics` downloads + Tokenized Subscribable iCal Feed (`/api/calendar/[token].ics`)** | Zero Google OAuth app verification overhead, works indefinitely across officer transitions, auto-updates subscribed calendars. |
| **Nomination Emails** | **HKN Google Apps Script Webhook (default, zero DNS) or Resend** | Notifies nominees when nominated by a peer with a direct link to accept/decline on the website. |

### System Flow Diagram

```mermaid
flowchart TD
    Visitor["Students, Corporate Recruiters, IEEE Visitors"] --> Vercel["Next.js App on Vercel (hkn.eecs.umich.edu)"]
    Vercel --> Public["Public Site (Home, Services, Requirements, Leadership, Companies)"]
    Vercel --> Portal["Authenticated Portal (Directory, Multi-Shift Events, Progress, Elections, Profile)"]
    Vercel --> Recruiter["Expiring Recruiter Link (/companies/resumes?token=...)"]
    Vercel --> Admin["Officer & Admin Console (CMS, Roster, Semesters, Résumés, Elections)"]
    Vercel --> ICal["iCal Feed (/api/calendar/token.ics)"]

    Vercel <--> Auth["Supabase Auth (Google OAuth + @umich.edu / Allowlist)"]
    Vercel <--> DB["Supabase PostgreSQL (Row-Level Security Enforced)"]
    Vercel <--> Storage["Supabase Storage (Photos/Logos Public + Résumés Private)"]
    Vercel -->|"Nomination Alert"| Mail["HKN Apps Script Mailer / Resend"]

    GitHub["GitHub Repo (HKNBetaEpsilon)"] -->|"PR -> Preview URL / Merge -> Production"| Vercel
    ICal -->|"Live Feed Subscription"| GCal["User Google Calendar"]
```

---

## Unified Brand & Design System (VSO-Compliant UMich + IEEE-HKN)

**Design Reference:** [IEEE-HKN Beta Epsilon — Website Design Concept (Figma)](https://www.figma.com/design/Y2dfhxR99uO0SrDXtOxJoo) · Interactive prototype: [hkn_visual_mockup_v3.html](file:///Users/michaelcapitani/.gemini/antigravity/brain/c5783184-1a70-4300-b858-4999ed143d78/hkn_visual_mockup_v3.html)

### Visual Direction (Architectural Editorial IEEE)
- **Avoid generic "rounded gray card" patterns:** Use crisp `0px–2px` architectural corners, open Light (`#FFFFFF`) and Dark Navy (`#071629`) canvases separated by `1px` structural hairline rules, underline tabs, bold full-bleed IEEE-HKN Navy bands, and unboxed tabular schedules/ledgers.
- **Brand-Aligned Status Palette (Minimize Off-Brand Green):** Anchor almost all UI states inside the official IEEE-HKN (PDF p. 14) + UMich color specifications—using **IEEE Blue (`#00629B`) / IEEE Process Cyan (`#44C8F5`)** for Approved/Complete/Active states, **IEEE-HKN Gold (`#FFC72C` / accessible `#8A5D00`)** for Signed-Up Projected/Pending states, and **IEEE-HKN Scarlet (`#BA0C2F` / `#F06A78`)** for Waitlist/Alert/Required states. Subtle UMich-harmonized accents (e.g., Taubman Teal `#00B2A9`) may be used sparingly where helpful, avoiding generic off-brand emerald greens.

### Color Palette Harmonization
| Semantic Token | Light Mode | Dark Mode | Origin, Contrast & Usage |
|---|---|---|---|
| `--bg-canvas` | `#FFFFFF` | `#071629` | Primary open page background |
| `--bg-surface` | `#F5F7FA` | `#0D223D` | Secondary bands, drawers, table headers |
| `--brand-navy` | `#002855` | `#002855` | IEEE-HKN Navy (PMS 295) / Michigan Blue harmony; hero, footer, primary chrome |
| `--brand-gold` | `#FFC72C` | `#FFC72C` | IEEE-HKN Gold (PMS 123 C) / Michigan Maize harmony; primary CTAs on Navy, projected bars |
| `--brand-gold-ink` | `#8A5D00` | `#FFC72C` | WCAG AA+ (`5.5:1` on White, `12.1:1` on Dark); pending/projected text labels |
| `--brand-ieee-blue` | `#00629B` | `#44C8F5` | IEEE Blue (`6.4:1` on White) / Process Cyan 60% (`9.6:1` on Dark); links, Approved/Complete |
| `--brand-scarlet` | `#BA0C2F` | `#F06A78` | IEEE-HKN Scarlet (`6.4:1` on White / `6.3:1` on Dark); Triple Diamond, Waitlist/Alerts |
| `--text-primary` | `#0B1220` | `#F8FAFC` | Primary copy (`> 16:1` contrast) |
| `--text-muted` | `#475569` | `#94A3B8` | Secondary captions & metadata (`>= 6.8:1` contrast) |

### Typography & Graphic Motifs
- **Display Headings (sparingly, per IEEE p. 15):** `Source Serif 4` (or `Merriweather`, UMich recommended) for major page/section display titles.
- **Body & UI:** `Open Sans` (official IEEE preferred web font, p. 15) + `IBM Plex Sans` (UMich recommended family) for crisp navigation and labels.
- **Technical Metadata:** `IBM Plex Mono` (`font-variant-numeric: tabular-nums`) for dates, credit hours (`6.0 / 10.0`), shift capacities (`7/10`), and check-in codes.
- **Navbar Lock-Up (IEEE-HKN Option 6):** Official IEEE-HKN horizontal logo (Navy/Black on Light, White on Dark; `>= 100px` wide, `>= ½x` clear space) separated by a vertical rule (`|`) from `Beta Epsilon Chapter` / `Ann Arbor, MI`.
- **Signature Motifs:** Unrotated **IEEE-HKN Triple Diamond** SVG (`25%–50%` opacity; navy diamond reversed to white on dark navy per p. 16), **45°/135° IEEE Wedge** accent bars (p. 17), and official **Outstanding Chapter / Key Chapter** badges (p. 8).

---

## Responsive Design (Desktop & Mobile) & Visual Accessibility

Every page and component must be engineered mobile-first and desktop-full-width with **WCAG 2.1 AA+** accessibility built in from Phase 0:

### Desktop & Mobile Layout Rules
- **Breakpoints:** Mobile (`360px–639px`, verified at `390px`), Tablet (`640px–1023px`), Desktop (`1024px–1440px+` full-width `max-w-6xl` container—never trapped in a narrow mobile column on desktop).
- **Adaptive Navigation:** Full horizontal underline navbar on desktop (`>= md`); clean compact lock-up + `>= 44×44px` menu toggle opening an accessible full-width **Mobile Navigation Drawer** (`aria-expanded`, `Escape` to close, focus management) on mobile.
- **Zero Horizontal Table Overflow on Mobile:** Multi-column tables (Upcoming Events, Multi-Shift RSVPs, Creator Attendance Approval & Credit Overrides, Activity Ledger, Chapter Progress Matrix) automatically switch to **stacked card/row layouts** below `md` so phones never require cramped horizontal scrolling.
- **Touch Targets & Form Ergonomics:** Every interactive button, checkbox label, tab, menu item, and input meets **`>= 44×44px`** minimum target size on mobile (`min-h-[44px]`), with full-width stacked primary CTAs on narrow viewports (critical for students RSVPing and scanning QR check-in codes on phones).

### Visual & Assistive Accessibility (WCAG 2.1 AA+)
- **Contrast Ratios:** Minimum **`4.5:1`** for normal text and **`3:1`** for large headings, icons, borders, and progress bar tracks across **both Light and Dark modes** (explicitly verifying Gold text on Light uses darkened `#8A5D00`, never raw `#FFC72C` on white).
- **Color Is Never the Only Signal:** Every status state pairs color with an **explicit icon and text label** (`✓ APPROVED`, `◷ SIGNED UP`, `! PENDING / FULL`) and dual-stage progress bars combine solid fill (Approved) with a diagonal hatched/striped pattern (Signed-Up Projected) so color-blind users distinguish stages immediately.
- **Typography Floor:** Minimum `14px–16px` body copy (`1.5–1.6` line-height) and `12px` minimum for monospace labels/badges—no microscopic `9px–10px` labels.
- **Keyboard & Screen Reader Semantics:**
  - Visible **`3px` high-contrast `:focus-visible` outline** on every interactive control (`#00629B` in Light, `#FFC72C` in Dark).
  - Skip-to-main-content link, semantic `<header>`, `<nav>`, `<main>`, `<footer>`, proper heading hierarchy (`h1` → `h2` → `h3`), `role="dialog" aria-modal="true"` with focus trap on Profile Drawers/modals, and `role="progressbar"` with `aria-valuenow` + `aria-label` on all requirement bars.
  - Respect `@media (prefers-reduced-motion: reduce)` on transitions and drawer animations.

---

## Navigation, Homepage & Page Layout Blueprint

### Top Navigation Bar (Full-Width Desktop + Clean Mobile Drawer)
Fixes TBP's crowded dropdowns and avoids V1/Solar Car's hidden desktop menus:

```text
[ IEEE-HKN | Beta Epsilon ]   About ▾   Requirements ▾   Events   Directory*   Companies   [☀/🌙]  [Sign In / My Portal ▾]
```
*(Items marked `*` appear dynamically based on sign-in tier: Guests do not see `Directory`; signed-in members see `My Portal ▾` containing My Progress, My Events, Elections, My Profile, and Admin Console when permitted.)*

- **About ▾:** Home Overview · Leadership *(grouped cards with 1-line role responsibilities)* · Student Services & Resources *(Tutoring, dB Cafe, Review Sessions, Bylaws — CMS-editable)*
- **Requirements ▾:** Invitation Requirements · Electing Requirements *(CMS + live semester targets)* · Active Member Requirements *(CMS + live semester targets)*
- **Events:** Upcoming & Past Events *(List + Month Calendar views, multi-shift slots with live capacity bars)*
- **Directory:** KTP-inspired segmented Member Lookup *(Tabs: `Active Members` · `Electees` · `Officers` · `Alumni` + V1-style instant search, Major/Grad/Initiation Semester filters + slide-over Profile Drawer)*
- **Companies:** Corporate Engagement *(Tech Talks, Info Sessions, Sponsorships)*, Tiered Sponsor Logo Wall *(Platinum/Gold/Silver/Bronze)*, Opt-in Résumé Book overview, Corporate Contact CTA
- **My Portal ▾ (signed in):** My Progress · My Events · Elections *(Nominations Board & Live Ballot)* · My Profile *(including Résumé upload & Personal iCal URL)* · Admin Console

### Homepage Storytelling Layout (Replacing TBP's "Wall of Events")
1. **Hero Section:** Crisp IEEE-Eta Kappa Nu Beta Epsilon headline, subtle Triple Diamond backdrop, full-color HKN Crest accent, and clear action buttons (*Explore Requirements*, *Upcoming Events*, *Partner With Us*).
2. **Legacy, Impact & Awards Strip (Solar Car / SWE style):** 4 CMS-editable quantified chapter highlights (e.g., *Chapter Founded*, *Active Members*, *Annual Service Hours*, *EECS Courses Tutored*) alongside official IEEE-HKN **Outstanding Chapter / Key Chapter** award badges.
3. **Who We Are & Three Pillars:** Concise overview of *Scholarship, Character, and Attitude* paired with real chapter photography and quick cards linking to **Student Services** (Tutoring, dB Cafe, Review Sessions).
4. **Upcoming Events Preview:** Compact 3–4 card strip of the next public events (showing date, location, and shift availability) + *"View Full Calendar →"* CTA.
5. **For Students / For Companies Split Band:** Dual callout for prospective EECS electees and corporate recruiters/sponsors, followed by a sleek preview of current chapter sponsors.
6. **IEEE-Wedge Footer:** VSO compliance attribution, EECS office location & chapter contact email, social links, and a **`"Report a Bug / Suggest Improvement"`** link (routing to a GitHub Issue template or quick feedback form).

---

## Authentication, Roles & Permissions

### Sign-In, CSV Import & Electee Onboarding
1. **Google OAuth (`@umich.edu` + Allowlist):** Persistent HTTP-only sessions via `@supabase/ssr`. All `@umich.edu` Google accounts can sign in automatically; non-`@umich.edu` emails (e.g., alumni or external advisors) are allowed only when pre-added to `allowed_emails` or `profiles`.
2. **Bulk CSV Import (Existing Members & Alumni):** Admins and officers with `can_manage_members` upload a CSV (`email`, `full_name`, `membership_status`, optional `major`, `grad_term`, `initiation_term`). Imported profiles default to **`open_to_contact = false`** (*Do Not Contact*) and auto-link when that member signs in with `@umich.edu`.
3. **Guided Electee Onboarding:** Officers pre-approve invited `@umich.edu` emails as `electee` (plus a fallback *"Request Electee Status"* form for students not yet pre-added). On first sign-in, approved electees complete a guided onboarding flow (photo, bio, major, grad term, interests, LinkedIn/GitHub, explicit contact opt-in, optional résumé upload) so new profiles are personalized from day one.

### Two-Layer Role & Permission Architecture
- **Layer 1 — `membership_status` (1 per user):** `umich_user` · `electee` · `active_member` · `inactive_member` · `alumni` *(unauthenticated = `guest`)*
- **Layer 2 — Stackable Positions & Admin-Assignable Flags:**
  - Positions: `is_officer` (+ `officer_title`, `officer_description`), `is_advisor` *(permanent read access + failsafe Admin recovery)*, `is_admin`
  - Granular Flags (grantable by Admins to **any** user, even non-officers):
    - `can_create_events`: Create/edit own events + shifts + approve attendance & override credits on own events
    - `can_approve_any_attendance`: Approve attendance & award ad-hoc credits on *any* event
    - `can_edit_content`: Edit Home, Requirements, Services, Companies/Sponsors, Awards, and Leadership via Admin CMS
    - `can_manage_members`: CSV import, electee pre-approval/queue, status updates, manual checklist toggles
    - `can_manage_elections`: Create/open/close election instances & moderate nominations
    - `can_manage_resumes`: Manage recruiter share links & export the opt-in Résumé Book

### Access Control Matrix
| Feature | Guest | `@umich.edu` | Electee | Member | Alumni | Officer / Permitted | Advisor / Admin |
|---|---|---|---|---|---|---|---|
| Home, Services, Requirements, Leadership, Companies | View | View | View | View | View | View (+ Edit w/ flag) | Full |
| Directory (Membership Lookup) | Hidden | Search Name & Status only | Full opt-in directory + Drawer | Full opt-in directory + Drawer | Full opt-in directory + Drawer | Full roster + admin filters | Full roster + export |
| Events & Shifts | Public events | Public + `@umich.edu` (RSVP) | All electee/org events | All member/org events | Public + alumni events | Create events/shifts + approve attendance | Full |
| My Progress / Activity Tracker | Hidden | Hidden | Electee dual-stage progress | Active Member dual-stage progress | Past activity history | Own + chapter progress matrix | Full + semester config |
| Elections (Nominations & Voting) | Hidden | Hidden | View slate (+ vote if enabled) | Nominate, Accept/Decline, Vote | View results | Create/manage elections (w/ flag) | Full |
| Résumé Book | Hidden (Expiring recruiter link only) | Hidden | Upload own opt-in PDF | Upload own opt-in PDF | Upload own opt-in PDF | Generate recruiter links + ZIP export (w/ flag) | Full |

---

## Database Schema (PostgreSQL on Supabase)

All tables enforce Row-Level Security (RLS) matching the matrix above.

```mermaid
erDiagram
    PROFILES ||--o{ EVENT_SIGNUPS : "signs up / attends"
    PROFILES ||--o{ EVENTS : "creates"
    PROFILES ||--o{ MANUAL_CREDITS : "receives"
    PROFILES ||--o{ CHECKLIST_COMPLETIONS : "completes"
    PROFILES ||--o{ LEADERSHIP_ENTRIES : "holds role"
    PROFILES ||--o| RESUMES : "uploads opt-in"
    PROFILES ||--o{ ELECTION_NOMINATIONS : "nominates / nominated"
    PROFILES ||--o{ ELECTION_VOTER_RECEIPTS : "marks voted"

    SEMESTERS ||--o{ REQUIREMENT_CATEGORIES : "defines"
    SEMESTERS ||--o{ CHECKLIST_ITEMS : "defines"
    SEMESTERS ||--o{ EVENTS : "hosts"
    SEMESTERS ||--o{ MANUAL_CREDITS : "tracks"
    SEMESTERS ||--o{ ELECTIONS : "runs"

    EVENTS ||--o{ EVENT_SHIFTS : "splits into shifts"
    EVENT_SHIFTS ||--o{ EVENT_SIGNUPS : "fills capacity"
    REQUIREMENT_CATEGORIES ||--o{ EVENTS : "credited by"
    REQUIREMENT_CATEGORIES ||--o{ MANUAL_CREDITS : "credited by"
    CHECKLIST_ITEMS ||--o{ CHECKLIST_COMPLETIONS : "tracked by"

    ELECTIONS ||--o{ ELECTION_POSITIONS : "lists roles"
    ELECTION_POSITIONS ||--o{ ELECTION_NOMINATIONS : "receives"
    ELECTION_POSITIONS ||--o{ ELECTION_BALLOTS : "tallies anonymously"
```

### Key Table Additions & Highlights

1. **Multi-Shift Events (`events`, `event_shifts`, `event_signups`):**
   - Every event has 1 or more `event_shifts` (`id`, `event_id`, `label` e.g. *"Shift 1: 1:00–2:00 PM"* or *"Full Event"*, `starts_at`, `ends_at`, `max_capacity`, `default_credits`). Single-slot events simply have one default shift under the hood, keeping the schema and UI unified!
   - `event_signups` links `(shift_id, profile_id)` with `status` (`signed_up` | `waitlisted` | `checked_in_pending` | `attended` | `no_show` | `cancelled`), `is_walk_in`, and **`awarded_credits numeric(6,2)`** (defaults to `shift.default_credits`, overridable individually or in bulk by the event creator / `can_approve_any_attendance` officer—e.g., changing 5 service hours to 6 for specific attendees or everyone).
   - Live capacity displays cleanly (`4/6 full` with visual capacity bar + automatic waitlist promotion on cancellation).

2. **Opt-In Résumé Book (`resumes`, `recruiter_links`):**
   - `resumes`: `profile_id` (PK), `storage_path` (private Supabase bucket), `file_name`, `opted_in` (`boolean default false`), `seeking` (`text[]`: `internship`, `full_time`, `co_op`, `research`), `grad_term`, `major`, `updated_at`.
   - `recruiter_links`: `id`, `token` (`uuid unique`), `company_name`, `label`, `created_by`, `expires_at`, `revoked_at`, `access_count`, `last_accessed_at`. Server route validates token before issuing short-lived signed PDF URLs or streaming a filtered ZIP archive.

3. **In-App Officer Elections (`elections`, `election_positions`, `election_nominations`, `election_voter_receipts`, `election_ballots`):**
   - `elections`: `id`, `semester_id`, `title`, `description_md`, `nominations_open_at`, `nominations_close_at`, `eligible_voter_statuses` (`text[]`), `status` (`draft` | `nominations_open` | `in_progress` | `closed`).
   - `election_positions`: `id`, `election_id`, `title`, `description`, `sort_order`, `voting_mode` (`single_choice` | `ranked_choice`), `voting_status` (`closed` | `open` | `tallied`). *(Per-position `voting_status` supports live in-person meetings with runner-up "drop-downs" or opening all roles together!)*
   - `election_nominations`: `id`, `position_id`, `nominee_profile_id`, `nominated_by_profile_id`, `status` (`pending` | `accepted` | `declined`), `statement_md`, `notified_at`, `responded_at`, `created_at`.
   - **True Secret Ballot:** `election_voter_receipts (position_id, profile_id, voted_at)` enforces 1-vote-per-member & quorum count, while `election_ballots (id, position_id, ranked_nominee_ids / choice, cast_at)` has **no foreign key or user identifier**, guaranteeing ballot secrecy even from Admins.

4. **CMS, Sponsors & Impact (`site_content`, `leadership_entries`, `sponsors`, `impact_metrics`, `chapter_awards`):**
   - `site_content`: slugs for `home_hero`, `home_about`, `home_pillars`, `services_overview`, `services_tutoring`, `services_db_cafe`, `services_bylaws`, `req_invitation`, `req_electing`, `req_active`, `companies_overview`, `companies_faq`.
   - `sponsors`: `id`, `name`, `tier` (`platinum` | `gold` | `silver` | `bronze`), `logo_url`, `website_url`, `is_active`, `sort_order`.
   - `impact_metrics` & `chapter_awards`: editable stat tiles and IEEE-HKN Outstanding/Key Chapter badge years rendered on the Homepage.

---

## Site Map & Route Structure

```text
/                                   # Home (Hero, Legacy/Awards strip, 3 Pillars, Next Events, Students/Companies split)
/services                           # Student Services & Resources (Tutoring, dB Cafe, Review Sessions, Bylaws)
/requirements                       # Requirements hub
/requirements/invitation            # Invitation Requirements (Admin CMS)
/requirements/electing              # Electing Requirements (Admin CMS + live semester targets)
/requirements/active-member         # Active Member Requirements (Admin CMS + live semester targets)
/leadership                         # Officers & Faculty Advisors (grouped cards + 1-line role responsibilities)
/companies                          # For Companies (Engagement options, Tiered Sponsor Wall, Résumé Book info, Contact)
/companies/resumes                  # Expiring Recruiter Résumé Book viewer (token-gated, filter + ZIP download)
/members                            # Segmented Directory (Actives/Electees/Officers/Alumni + search + Profile Drawer)
/events                             # Multi-Shift Events (List + Month Calendar views, capacity bars, category filters)
/events/[id]                        # Event detail, Shift RSVP/Waitlist, GCal/.ics sync, Creator Attendance & Overrides
/events/new                         # Event & multi-shift builder (gated by can_create_events / is_admin)
/progress                           # My Activity & Requirements Progress (dual-stage bars, checklists, activity log)
/elections                          # Officer Elections (2-week Nominations Board, Accept/Decline, Live Secret Ballot)
/profile                            # My Profile, Contact Opt-in, Résumé PDF upload, Personal iCal Feed URL
/onboarding                         # Guided first-time Electee profile completion flow
/admin                              # Officer & Admin Console:
  /admin/content                    #   Markdown CMS (Home, Services, Requirements, Companies, Stats & Awards)
  /admin/leadership                 #   Officers & Advisors CRUD + headshots + role descriptions
  /admin/sponsors                   #   Tiered Sponsor Logo Wall CRUD
  /admin/members                    #   Roster, CSV bulk import, Electee queue, Role & Granular Permission toggles
  /admin/semesters                  #   Active semester, Requirement Categories, Manual Checklists
  /admin/progress                   #   Chapter-wide Electee/Member progress matrix + manual credits + CSV export
  /admin/resumes                    #   Recruiter share link generator/revocation + Officer ZIP/CSV export
  /admin/elections                  #   Election instance builder, nomination tracker, live per-position voting controls
/api/calendar/[token].ics           # Personal subscribable iCalendar feed of a user's signed-up shifts
/api/events/[id]/ics                # Single-event/shift .ics download
/api/resumes/zip                    # Authenticated/token-verified filtered Résumé Book ZIP generator
```

---

## Phased Build & Collaborator Handoff Roadmap

Workflow: **Branch + Pull Request per phase** (`phase-0-foundation` → `phase-6-launch`), automatic **Vercel Preview URLs** on every PR for officer review, scoped **GitHub Issues** for parallel collaborators, and a **`/docs/phases/phase-N-handoff.md`** written at every phase boundary.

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

> [!TIP]
> **Standard Per-Phase Exit Gate (Required on Every PR from Phase 0 onward)**
> Every phase PR must pass:
> 1. `npm run typecheck`, `npm run lint`, and `npm run test` (CI green).
> 2. **Desktop (`1440px`) + Mobile (`390px`)** visual check in Chrome DevTools (zero horizontal overflow, `>= 44×44px` mobile touch targets).
> 3. **Light + Dark Mode** contrast & brand check (`>= 4.5:1` text contrast, icon + label status pairing, VSO & IEEE-HKN compliance).
> 4. **Keyboard Tab walkthrough** (visible `:focus-visible` outlines, Escape closes drawers/modals) + updated `/docs/phases/phase-N-handoff.md`.

---

### Phase 0 — Accounts, UI Primitive Kit & Base `@umich.edu` Auth (`branch: phase-0-foundation`)
- Set up shared chapter accounts (GitHub `HKNBetaEpsilon`, Vercel, Supabase, Google Cloud OAuth) and initiate EECS DCO DNS ticket for `hkn.eecs.umich.edu`.
- Initialize Next.js (App Router, TypeScript) + Tailwind CSS + shadcn/ui + `next-themes` + Supabase SSR client.
- **Wire Base `@umich.edu` Google Auth + Bootstrap Admin Gate:** Configure Supabase Google OAuth + persistent cookies + minimal `profiles` & `allowed_emails` bootstrap so Phase 1's Admin CMS is protected by real `@umich.edu` Admin login immediately (zero throwaway auth code).
- **Build the Reusable Architectural IEEE UI Primitive Kit** (synced with [Figma](https://www.figma.com/design/Y2dfhxR99uO0SrDXtOxJoo)) + **`docs/DESIGN_SYSTEM.md`** + dev-only `/dev/ui` preview route to prevent collaborator UI drift:
  - `BrandAccentRule`, `ChapterLockup` (Light/Dark Option 6), `MobileNavDrawer` (`44px` targets), `TripleDiamondBackdrop`, `WedgeFooter` (VSO attribution + `"Report a Bug"` link), `HairlineSection`, `StatusLabel` (icon + text), `CapacityBar`, `DualProgressBar`, and `ResponsiveLedger` (auto-stacks tables on mobile).
- Add collaboration scaffolding (`CONTRIBUTING.md`, PR/Bug Issue templates, `.env.example`, `/docs/phases/`).
- **Handoff Deliverable:** Live branded desktop/mobile shell + working `@umich.edu` sign-in on Vercel preview, `docs/DESIGN_SYSTEM.md`, and `phase-0-handoff.md`.

---

### Phase 1 — Public Website, Core Semester Schema & Admin CMS (`branch: phase-1-public-cms`)
- **Create Core Foundation Migrations Early:** `semesters`, `requirement_categories` (seeded with current semester + tracks so Leadership, Events, Progress, and Elections share one canonical schema from day one without refactoring), plus `site_content`, `leadership_entries`, `sponsors`, `impact_metrics`, and `chapter_awards`.
- Build polished, responsive public pages using Phase 0 primitives:
  - **Home (`/`):** Navy hero + Triple Diamond & Crest/photo slot, 4-col (`2×2` mobile) Legacy/Impact strip + IEEE-HKN Award badges, Serving Michigan EECS + Next Chapter Events preview, Corporate split band, Wedge Footer.
  - **Student Services (`/services`):** Tutoring, dB Cafe, Review Sessions, Bylaws (CMS-driven).
  - **Requirements (`/requirements/invitation`, `/electing`, `/active-member`):** CMS Markdown + live seeded semester targets.
  - **Leadership (`/leadership`):** Executive Board, Committee Chairs, Faculty Advisors with headshots & 1-line role descriptions.
  - **For Companies (`/companies`):** Corporate involvement options, tiered Sponsor Logo Wall, Résumé Book overview, Corporate Contact section.
- Build `/admin/content`, `/admin/leadership`, and `/admin/sponsors` (Markdown split-preview editing + Supabase Storage uploads), protected by Phase 0's real `@umich.edu` Admin auth.
- **Handoff Deliverable:** Launch-grade public presence in Light & Dark modes on Desktop/Mobile; zero-code officer CMS live; `phase-1-handoff.md`.

---

### Phase 2 — Two-Layer Permissions, Onboarding & Segmented Directory (`branch: phase-2-roles-directory`)
- Expand `profiles` + strict **Row-Level Security (RLS)** policies for the full two-layer model (`membership_status` + stackable `Officer` / `Advisor` / `Admin` + granular Admin-assignable capability flags) and pre-seeded profile auto-claiming trigger.
- Build `/admin/members`:
  - **Bulk CSV Importer** (creates basic profiles defaulting to `open_to_contact = false`).
  - **Electee Email Pre-Approval & Self-Request Queue**.
  - **Admin Role & Granular Permission Toggles** (grantable to any user, officer or not).
- Build `/onboarding` (guided Electee profile setup) and `/profile` (self-service profile & contact opt-in controls).
- Build `/members` (**KTP + V1-inspired Directory**): Segmented underline tabs (`All`, `Actives`, `Electees`, `Officers`, `Alumni`), Initiation Semester & Major/Open-to-Contact filters, instant search, accessible status labels (`✓ CONTACT` / `PRIVATE`), and focus-trapped slide-over **Profile Drawer**, enforcing tiered visibility.
- **Handoff Deliverable:** Verified RLS role boundaries across all tiers, CSV import + auto-claim + Electee onboarding tested; `phase-2-handoff.md`.

---

### Phase 3 — Multi-Shift Events, Calendar Sync & Attendance Overrides (`branch: phase-3-events-calendar`)
- Create migrations & RLS for `events`, `event_shifts`, and `event_signups` (linking directly to Phase 1's `semesters` and `requirement_categories`, with `awarded_credits` override & waitlist order).
- Build `/events` (List + Month Calendar views, category filters, shift capacity bars like `7/10 FILLED`), `/events/new`, and `/events/[id]`.
- Implement RSVP/Waitlist + **One-click "Add to Google Calendar"** + `.ics` download + personal subscribable `/api/calendar/[token].ics` feed (also linked in `/profile`).
- Build the **Creator Attendance Approval Tab** (using `ResponsiveLedger` so officers can approve from their phones!): RSVP checklist, "Approve All", "Add Walk-in", optional expiring **Check-In Code / QR**, and **per-person + bulk credit override controls** (e.g., `5.0 → 6.0` service hours).
- Wire Home page's Next Chapter Events strip to live public events.
- **Handoff Deliverable:** End-to-end multi-shift RSVP → Google Calendar/iCal → mobile-friendly attendance approval with credit overrides; `phase-3-handoff.md`.

---

### Phase 4 — Activity Tracking & Semester Operations (`branch: phase-4-activity-tracking`)
- Create migrations & RLS for `checklist_items`, `member_checklist_completions`, and `manual_credits`.
- Build `/admin/semesters` (create/switch active semester, edit Electee & Active Member requirement categories, manage manual checklists).
- Build `/progress` (**My Progress**): Accessible `DualProgressBar` (Approved solid IEEE Blue/Cyan + Signed-Up Projected striped Gold), non-event checklist (`✓ DONE` / `! PENDING`), *"Browse matching events →"* links, and responsive Activity Ledger.
- Build `/admin/progress` (chapter-wide Electee/Active progress matrix, manual checklist toggles, quick **Award Ad-Hoc Credit** modal, CSV export).
- **Optional Milestone — Core Beta Launch:** At the end of Phase 4, every core public, directory, event, calendar, and requirement-tracking feature is complete. If aligned with the start of a UMich semester, the chapter can optionally run a mid-project RLS check and soft-launch on `hkn.eecs.umich.edu`, then ship Phases 5A & 5B seamlessly as feature updates.
- **Handoff Deliverable:** Unit-tested progress calculation engine + chapter-wide officer dashboard; `phase-4-handoff.md`.

---

### Phase 5A (Parallel Track) — Opt-In Résumé Book & Recruiter Portal (`branch: phase-5a-resume-book`)
*Independent of Phase 5B — can be built or handed off in parallel after Phase 2/4.*
- Create private Supabase Storage bucket (`resumes`) + `resumes` and `recruiter_links` tables with strict RLS.
- Add résumé PDF upload + opt-in + Seeking/Major/Grad metadata to `/profile` and `/onboarding`.
- Build `/admin/resumes` (generate/revoke labeled expiring company links, view access counts, Officer filtered ZIP/CSV export) and `/companies/resumes` (zero-login token-gated recruiter portal with filters, short-lived signed PDF previews, and filtered ZIP download).
- **Handoff Deliverable:** Verified private résumé RLS, expired/revoked token `403` tests, and recruiter ZIP flow; `phase-5a-handoff.md`.

---

### Phase 5B (Parallel Track) — Officer Elections & Nominations Board (`branch: phase-5b-elections`)
*Independent of Phase 5A — can be built or handed off in parallel after Phase 2/4.*
- Create migrations & RLS for `elections`, `election_positions`, `election_nominations`, `election_voter_receipts`, and completely unlinked anonymous `election_ballots`.
- Wire the **HKN Google Apps Script Mailer Webhook** behind a swappable `sendEmail()` helper to send official `@umich.edu` nomination alerts with direct on-site Accept/Decline links.
- Build `/admin/elections` (create election instance, define positions, manage 2-week nomination window, live per-position Open/Close voting controls + instant "Add Drop-Down Nominee") and `/elections` (Live Nominations Board, self/peer nominate, on-site Accept/Decline + candidate statement, optional in-person Secret Ballot voting & tally).
- **Handoff Deliverable:** Verified nomination email → on-site Accept/Decline flow, secret-ballot isolation tests, and single/ranked-choice tally unit tests; `phase-5b-handoff.md`.

---

### Phase 6 — Full Security Audit, Core Web Vitals, Launch & Transition Playbook (`branch: phase-6-launch`)
- **Full Security & Privacy Audit:** Run Supabase security advisors & end-to-end RLS penetration checks across every role (`Guest`, `@umich.edu`, `Electee`, `Member`, `Alumni`, `Officer`, `Advisor`, `Admin`, and `Recruiter Link`).
- **Final Accessibility & Performance Polish (Chrome DevTools):** Verify WCAG 2.1 AA+ compliance, screen-reader landmarks, brand rules, and Core Web Vitals (LCP/CLS) across all shipped routes in Light & Dark modes.
- **Longevity Safeguards:**
  - Weekly scheduled health-check query (GitHub Action / Vercel Cron) so Supabase free-tier DB never auto-pauses over summer/winter breaks.
  - Write **`/docs/OFFICER_TRANSITION_RUNBOOK.md`** (annual handoff checklist for GitHub/Vercel/Supabase/Google OAuth/Apps Script ownership, Advisor failsafe verification, starting a new semester, running elections, and managing recruiter links).
- **Production Cutover (if not already live after Phase 4):** Bind `hkn.eecs.umich.edu` in Vercel, confirm SSL, update Google OAuth redirect URIs, and execute live production smoke test.

---

## Verification Plan

### Automated Tests
- **CI on Every PR (`GitHub Actions`):** `npm run typecheck`, `npm run lint`, and `npm run test` (Vitest).
- **Unit Tests (Vitest):**
  - Dual-stage progress math (approved `awarded_credits` + `manual_credits` vs. upcoming `signed_up` shift projections; waitlisted/cancelled excluded; fractional hours & overrides).
  - Multi-shift capacity & automatic waitlist promotion logic.
  - iCalendar (`.ics`) & Google Calendar URL generation (`America/Detroit` timezone accuracy).
  - CSV roster importer (email normalization, default `open_to_contact = false`, deduplication).
  - Election tallying (single-choice, ranked-choice IRV, abstain handling).
- **Database / RLS Tests:** Verify Guests cannot query member profiles/resumes; `@umich.edu` non-members only see name/status; expired/revoked recruiter tokens return `403`; election ballots have zero user correlation; only event creators or `can_approve_any_attendance` officers can approve attendance or override credits.

### Manual & Browser Verification (Chrome DevTools)
- **Brand & Visual QA:** Inspect every page in Light & Dark modes on desktop and mobile—verifying IEEE-HKN logo contrast/clear space, unrotated Triple Diamond, full-color Crest, hyphenated naming, and zero UMich trademarks.
- **Full Role E2E Walkthroughs:** Test `Guest`, `@umich.edu`, `Electee`, `Active Member`, `Alumni`, `Officer`, `Admin`, and an expiring `Recruiter Link` end-to-end across CSV import, Electee onboarding, multi-shift RSVP + Google Calendar, attendance approval (`5 → 6` hour override), Progress bars, Résumé ZIP download, and Elections nomination → email → Accept → secret ballot.
- **Accessibility & Performance Audit:** Run Chrome DevTools a11y + LCP audits on Home, Directory, Events, My Progress, and Companies before production cutover.
