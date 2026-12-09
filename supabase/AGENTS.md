# Database, RLS & Migration Rules (`supabase/`)

Apply these rules whenever authoring SQL migrations, database functions, storage policies, or Row-Level Security (RLS) policies.

## Row-Level Security (RLS)
- **Every table MUST have RLS enabled.** Never rely on frontend hiding or client-side checks for authorization.
- Explicitly verify both `anon` and `authenticated` access paths:
  - Public catalog/reference tables (e.g., `db_cafe_hours`, `db_cafe_menu_items`, public CMS pages, public awards/events) must have clean `anon` `SELECT` policies without leaking member-only fields (such as HKN member pricing or private contact info).
  - Officer/Admin writes must check role/position/permission flags in SQL (respecting Advisor failsafe access where applicable).

## Non-Negotiable Data & Privacy Invariants
- **CSV Imported Profiles:** MUST default to `open_to_contact = false` (*Do Not Contact*).
- **Event Attendance Overrides:** Preserve `awarded_credits` numeric override support on `event_signups` (editable by event creator or officer with `can_approve_any_attendance`).
- **True Secret Ballot (Elections):** `election_voter_receipts` and `election_ballots` MUST NEVER have a foreign key, user ID, or joinable identifier linking a voter to their ballot.
- **Private Storage:** Résumé Book PDFs and requirement/photocomp uploads must enforce bucket-level access policies and file validation (size/MIME/path hardening).

## Migration Hygiene
- Add new changes as timestamped additive SQL files in `supabase/migrations/` (`YYYYMMDDNNNN_<short_slug>.sql`).
- Do **not** rewrite or delete migrations that have already been applied to production/staging.
- Prefer idempotent guards (`IF NOT EXISTS`, `DROP POLICY IF EXISTS ... CREATE POLICY ...`) when updating policies or indexes.
