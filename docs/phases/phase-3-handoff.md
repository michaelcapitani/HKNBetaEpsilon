# Phase 3 Handoff — Multi-Shift Events, Calendar Feeds & Creator Attendance Approval

- **Branch:** `phase-3-events-calendar`
- **Status:** Implemented & verified locally (TypeScript, ESLint, Vitest 15/15, Production Build). Ready for Supabase migration `0004` execution and merge to `main`.

---

## 1. What Was Built

### Database Schema, Atomic Waitlist & iCal RPCs
- **Migration:** [`supabase/migrations/202612020004_phase3_events_calendar.sql`](../../supabase/migrations/202612020004_phase3_events_calendar.sql)
  - Created `public.events`, `public.event_shifts`, and `public.event_registrations` with RLS enabled on every table.
  - Added non-exposed `private` `SECURITY DEFINER` (`SET search_path = ''`) helpers: `private.current_profile_id()`, `private.can_create_events()`, `private.can_approve_event(p_event_id)`.
  - Added atomic `SECURITY DEFINER` RPCs:
    - `public.get_shift_counts(p_event_ids)` — returns aggregate registered/waitlisted counts (zero PII).
    - `public.rsvp_for_shift(p_shift_id)` — row-locks the shift (`FOR UPDATE`), checks capacity, and atomically assigns `registered` or `waitlisted`.
    - `public.cancel_shift_rsvp(p_shift_id)` — cancels the user's RSVP and **automatically promotes** the earliest waitlisted registrant if a confirmed seat opened.
    - `public.qr_checkin_shift(p_shift_id, p_code)` — validates the shift's 8-character check-in code and records on-site check-in for creator confirmation.
    - `public.get_ical_feed_events(p_token)` — authorizes strictly via `profiles.calendar_feed_token` so calendar apps can subscribe without session cookies.
  - Seeded 2 starter Fall 2026 events (*EECS Peer Tutoring & dB Café Study Hours* with 2 shifts, and *IEEE-HKN Technical Resume Review & Hardware Tech Talk*).

### Calendar Sync & RFC-5545 Feeds
- [`src/lib/events/calendar.ts`](../../src/lib/events/calendar.ts) & [`src/lib/events/calendar.test.ts`](../../src/lib/events/calendar.test.ts): RFC-5545 `.ics` generator (CRLF line endings, UTC timestamps, text escaping) and Google Calendar `TEMPLATE` deep-link builder.
- [`src/app/api/calendar/event/[shiftId]/route.ts`](../../src/app/api/calendar/event/[shiftId]/route.ts): One-click `.ics` download for any shift.
- [`src/app/api/calendar/feed/[token]/route.ts`](../../src/app/api/calendar/feed/[token]/route.ts): Personal subscribable `text/calendar` iCal feed for Google Calendar, Apple Calendar, and Outlook.

### Events Schedule, Multi-Shift RSVP & Creator Attendance Console
- `/events` ([`src/app/events/page.tsx`](../../src/app/events/page.tsx), [`src/components/events/events-catalog-client.tsx`](../../src/components/events/events-catalog-client.tsx)):
  - Segmented tabs (`Upcoming`, `My RSVPs`, `Past Events`), category filter, personal iCal subscription copy bar, live `CapacityBar` per shift, one-click RSVP / Join Waitlist / Cancel, Google Calendar & `.ics` buttons.
- `/events/[id]` ([`src/app/events/[id]/page.tsx`](../../src/app/events/[id]/page.tsx), [`src/components/events/event-detail-client.tsx`](../../src/components/events/event-detail-client.tsx), [`src/app/events/[id]/actions.ts`](../../src/app/events/[id]/actions.ts)):
  - On-site QR / Check-In code entry (auto-filled via `?shift=...&checkin=...` query params).
  - Organizer Attendance Console (visible to event creator, Admins, and `can_approve_any_attendance`): shareable check-in code & link, **Bulk Approve All Registered** with credit override, per-person **Approve / No-Show / Reject** with numeric credit override, and **Add Walk-In** by uniqname or email.
- `/admin/events` ([`src/app/admin/events/page.tsx`](../../src/app/admin/events/page.tsx), [`src/components/admin/events-admin-console.tsx`](../../src/components/admin/events-admin-console.tsx), [`src/app/admin/events/actions.ts`](../../src/app/admin/events/actions.ts)):
  - Multi-shift Event Creator (semester, requirement category, visibility, default credits, dynamic 1..N shifts with capacity caps) + event management list.

---

## 2. Live Supabase Action Required (30 seconds)
1. Open the Supabase SQL Editor: https://supabase.com/dashboard/project/uqrxewnkrbddcjwhqjjg/sql/new
2. Paste and run [`supabase/migrations/202612020004_phase3_events_calendar.sql`](../../supabase/migrations/202612020004_phase3_events_calendar.sql).

---

## 3. Verification Gates
- `npm run typecheck`: Passed (0 errors)
- `npm run lint`: Passed (0 warnings/errors)
- `npm run test`: Passed (15/15 tests across 4 suites)
- `npm run build`: Passed (26 routes built cleanly)

---

## 4. Next Phase
- **Phase 4 (`branch: phase-4-activity-tracking`):** Manual checklists (Dues, Interview, etc.), Ad-hoc officer credits, `/progress` dual-stage Approved + Signed-Up Projected bars, `/admin/semesters`, and `/admin/progress` chapter matrix + CSV export.
