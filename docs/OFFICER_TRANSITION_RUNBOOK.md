# IEEE-HKN Beta Epsilon — Officer Transition & Operations Runbook

This runbook is designed so any incoming IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon officer board can take over, operate, and update the chapter website and portal in under 30 minutes — with zero code changes required for routine semester operations.

---

## 1. Infrastructure & Account Ownership

| Service | Resource / Identifier | Purpose |
| --- | --- | --- |
| **GitHub** | `michaelcapitani/HKNBetaEpsilon` (MIT) | Source code, migrations, and pull requests |
| **Vercel** | Project `hkn-beta-epsilon` (Team `HKN`) | Hosting, auto-deploys from `main`, weekly keepalive cron |
| **Supabase** | Project `hkn-beta-epsilon` (`uqrxewnkrbddcjwhqjjg`, `us-east-2`) | PostgreSQL DB, Row-Level Security, Google OAuth, Storage (`public-assets`, `resumes`) |
| **Google Cloud / OAuth** | Shared HKN Google account | `@umich.edu` Google OAuth Client ID & Secret |
| **Google Apps Script** | `HKN Beta Epsilon Mailer` Web App | Free chapter email webhook (`docs/HKN_MAILER_APPS_SCRIPT.gs`) |
| **Figma** | [Design Concept File](https://www.figma.com/design/Y2dfhxR99uO0SrDXtOxJoo) | Brand tokens, components, and Desktop/Mobile Light/Dark specs |

---

## 2. Annual Officer Transition Checklist (30 Minutes)

1. **Grant Incoming Admins & Officers (`/admin/members`):**
   - Have incoming officers sign in once at `/login` with their `@umich.edu` Google account.
   - An outgoing Admin opens `/admin/members`, sets `is_officer = true` + `officer_title`, grants `is_admin = true` to the incoming President, VP, and Webmaster, and grants granular `can_*` flags (`can_edit_content`, `can_manage_members`, `can_create_events`, `can_approve_any_attendance`, `can_manage_resumes`, `can_manage_elections`) as needed.
   - Verify the **Faculty Advisor** account has `is_advisor = true` (permanent failsafe Admin recovery if all student Admins graduate!).
2. **Update Public Leadership Page (`/admin/leadership`):**
   - Update Executive Board & Committee Chair names, titles, descriptions, and headshots — changes publish live to `/leadership` immediately.
3. **Transfer Shared Infrastructure Access:**
   - Add incoming Webmaster/President to GitHub, Vercel Team `HKN`, and Supabase Org `HKN`.
   - Confirm the shared HKN Google account owns the Google OAuth client and the `HKN Beta Epsilon Mailer` Apps Script project.
4. **Revoke Outgoing Admin Access:**
   - Once incoming Admins confirm access to `/admin`, downgrade outgoing officers from `is_admin` / `is_officer` to `active_member` or `alumni` in `/admin/members`.

---

## 3. Routine Semester Rollover Checklist (Zero Code)

1. **Create & Activate New Semester (`/admin/semesters`):**
   - Create the upcoming term (e.g., `Winter 2027`), click **Set Active**, and configure Electee & Active Member requirement rules (`hours`, `events`, `points`, `checklist`).
2. **Import or Pre-Approve New Electees (`/admin/members`):**
   - Use **Electee Queue & Pre-Approval** to paste invited `@umich.edu` emails as `electee`, or upload a CSV via **Bulk CSV Import** (all imported profiles default strictly to `Private / Do Not Contact` until the member opts in).
   - Monitor **Pending Electee Self-Requests** for invited students who signed in early.
3. **Update Public Copy & Sponsors (`/admin/content`, `/admin/sponsors`):**
   - Update semester dates, dB Café / tutoring hours, and corporate sponsor logos.
4. **Publish Events & Track Attendance (`/admin/events` → `/events/[id]`):**
   - Create multi-shift events linked to the active semester and requirement category.
   - On-site: share the 8-character check-in code or link, add walk-ins, and bulk/individually approve attendance with credit overrides.
5. **Track Progress & Export Initiation Report (`/admin/progress`):**
   - Verify manual checklists (Initiation Dues, Electee Interview), award any ad-hoc credits, and click **Export CSV**.
6. **Corporate Résumé Book (`/admin/resumes`):**
   - Generate 7/14/30/90-day zero-login `/recruiter/[token]` links for sponsors and revoke expired/unused links.
7. **Officer Elections (`/admin/elections`):**
   - Create an Election Instance (1-click 9-position standard slate), open 2-week nominations, then run live secret ballots with instant drop-downs.

---

## 4. Environment Variables Reference

| Variable | Required For | Where Set |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | All Supabase features | `.env.local` + Vercel |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | All Supabase features | `.env.local` + Vercel |
| `SUPABASE_SERVICE_ROLE_KEY` | Zero-login recruiter PDF/ZIP streaming from private `resumes` bucket | `.env.local` + Vercel (Secret) |
| `HKN_MAILER_WEBHOOK_URL` | Default Google Apps Script mailer (1,500 recipients/day Workspace `MailApp` quota) | `.env.local` + Vercel |
| `HKN_MAILER_WEBHOOK_SECRET` | Shared secret matching Apps Script `MAILER_SECRET` | `.env.local` + Vercel (Secret) |
| `RESEND_API_KEY` | Optional Resend API key to scale past Google Workspace's 1,500/day limit (or act as automatic spillover) | `.env.local` + Vercel (Secret) |
| `RESEND_FROM_EMAIL` | Verified sender address for Resend (e.g., `noreply@hkn.eecs.umich.edu`) | `.env.local` + Vercel |
| `HKN_MAILER_PROVIDER` | Optional transport priority: `auto` (default, prefers Resend if set), `apps_script` (Apps Script primary + Resend failover), or `resend` | `.env.local` + Vercel |
| `CRON_SECRET` | Authenticating weekly `/api/cron/keepalive` requests | Vercel (auto-injected on Cron) |
| `NEXT_PUBLIC_SITE_URL` | Links inside outbound chapter emails (defaults to `https://hkn.eecs.umich.edu`) | Vercel |

---

## 5. EECS DCO Custom Domain Cutover (When Ready)
1. Use the prepared template in [`docs/EECS_DCO_DNS_EMAIL.md`](./EECS_DCO_DNS_EMAIL.md) to request a `CNAME` (or `A` record) from EECS DCO pointing `hkn.eecs.umich.edu` to Vercel.
2. Add `hkn.eecs.umich.edu` in Vercel → Project Settings → Domains.
3. Add `https://hkn.eecs.umich.edu/auth/callback` to Supabase → Authentication → URL Configuration → Redirect URLs and update Site URL to `https://hkn.eecs.umich.edu`.

---

## 6. Emergency Failsafe Admin Recovery
If all student Admins lose access:
1. Any user with `is_advisor = true` can sign in and restore `is_admin = true` in `/admin/members`.
2. Alternatively, run in the Supabase SQL Editor:
   ```sql
   update public.profiles set is_admin = true where email = 'incoming-president@umich.edu';
   ```
