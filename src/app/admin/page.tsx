import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import {
  canAccessAdminConsole,
  canCreateEvents,
  canEditSiteContent,
  canManageElections,
  canManageMembers,
  canManageProgress,
  canManageResumes,
  canViewRoster,
} from "@/lib/auth/policy";
import { HairlineSection, ResponsiveLedger } from "@/components/ui/hairline-section";
import { StatusLabel } from "@/components/ui/status-label";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { MailerTestCard } from "@/components/admin/mailer-test-card";
import { isMailerConfigured } from "@/lib/email/mailer";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const profile = await getCurrentProfile();

  if (!profile) {
    redirect("/login?next=/admin");
  }

  if (!canAccessAdminConsole(profile)) {
    return (
      <HairlineSection
        eyebrow="Access Restricted"
        eyebrowTone="scarlet"
        title="Officer or Admin Permissions Required"
      >
        <p className="max-w-xl text-sm" style={{ color: "var(--text-secondary)" }}>
          You are signed in as{" "}
          <span className="font-tech font-semibold">{profile.email}</span>,
          which does not currently hold Admin, Advisor, or Officer permissions.
        </p>
      </HairlineSection>
    );
  }

  const canEdit = canEditSiteContent(profile);
  const canEditMembers = canManageMembers(profile);
  const canSeeRoster = canViewRoster(profile);
  const canManageEvents = canCreateEvents(profile);
  const canEditProgress = canManageProgress(profile);
  const canEditResumes = canManageResumes(profile);
  const canEditElections = canManageElections(profile);

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Officer & Admin Console
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Chapter Administration
          </h1>
          <p className="text-sm text-slate-200">
            Signed in as{" "}
            <span className="font-tech font-semibold text-white">
              {profile.email}
            </span>{" "}
            ({profile.is_admin ? "Admin" : profile.is_advisor ? "Advisor" : "Officer"}).
          </p>
        </div>
      </section>

      <AdminSubnav activePath="/admin" />

      <HairlineSection
        eyebrow="Active Modules"
        eyebrowTone="blue"
        title="Zero-Code Content & Portal Management"
      >
        <ResponsiveLedger
          rows={[
            {
              id: "cms-content",
              primary: (
                <Link
                  href="/admin/content"
                  className="hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  Site Content, Homepage Metrics &amp; Awards CMS
                </Link>
              ),
              secondary:
                "Edit Home, Impact Metrics, Chapter Awards, Student Services, Requirements, and Corporate copy",
              meta: "/admin/content",
              status: (
                <StatusLabel
                  tone={canEdit ? "approved" : "neutral"}
                  label={canEdit ? "Live · Edit" : "Read Only"}
                />
              ),
              accentTone: "blue",
            },
            {
              id: "nationals-hub",
              primary: (
                <Link
                  href="/admin/nationals"
                  className="hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  IEEE-HKN Nationals Chapter Operations Hub
                </Link>
              ),
              secondary:
                "Auto-compiled Chapter Activity Reports (14-day tracker), Annual Report rollup, Induction CSV & vTools officers",
              meta: "/admin/nationals",
              status: <StatusLabel tone="approved" label="Live · Nationals" />,
              accentTone: "gold",
            },
            {
              id: "db-cafe-pos",
              primary: (
                <Link
                  href="/db-cafe/pos"
                  className="hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  dB Cafe Register, Inventory &amp; Revenue POS
                </Link>
              ),
              secondary:
                "Cash & Venmo (@HKN-BE) sales register, barcode stock management, and revenue analytics",
              meta: "/db-cafe/pos",
              status: <StatusLabel tone="approved" label="Live · POS" />,
              accentTone: "gold",
            },
            {
              id: "photocomp-admin",
              primary: (
                <Link
                  href="/admin/photocomp"
                  className="hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  Photocomp Rounds, Moderation &amp; ZIP Export
                </Link>
              ),
              secondary:
                "Manage chapter photo rounds, feature winners, moderate submissions, and download ZIP archives",
              meta: "/admin/photocomp",
              status: <StatusLabel tone="approved" label="Live · Media" />,
              accentTone: "blue",
            },
            {
              id: "cms-leadership",
              primary: (
                <Link
                  href="/admin/leadership"
                  className="hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  Officers & Advisors
                </Link>
              ),
              secondary:
                "Manage Executive Board, Committee Chairs, role descriptions, and headshots",
              meta: "/admin/leadership",
              status: (
                <StatusLabel
                  tone={canEdit ? "approved" : "neutral"}
                  label={canEdit ? "Live · Edit" : "Read Only"}
                />
              ),
              accentTone: "blue",
            },
            {
              id: "cms-sponsors",
              primary: (
                <Link
                  href="/admin/sponsors"
                  className="hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  Tiered Sponsor Wall
                </Link>
              ),
              secondary:
                "Manage Platinum, Gold, Silver, and Bronze corporate partners and logos",
              meta: "/admin/sponsors",
              status: (
                <StatusLabel
                  tone={canEdit ? "approved" : "neutral"}
                  label={canEdit ? "Live · Edit" : "Read Only"}
                />
              ),
              accentTone: "blue",
            },
            {
              id: "phase-2",
              primary: (
                <Link
                  href="/admin/members"
                  className="hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  Members, CSV Import, Electee Queue & Permissions
                </Link>
              ),
              secondary:
                "Manage two-layer roles, granular permission flags, electee self-requests, and CSV roster imports",
              meta: "/admin/members",
              status: (
                <StatusLabel
                  tone={canEditMembers ? "approved" : canSeeRoster ? "neutral" : "pending"}
                  label={
                    canEditMembers
                      ? "Live · Edit"
                      : canSeeRoster
                        ? "Read Only"
                        : "Restricted"
                  }
                />
              ),
              accentTone: "blue",
            },
            {
              id: "phase-3",
              primary: (
                <Link
                  href="/admin/events"
                  className="hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  Multi-Shift Events, Calendar Feeds & Attendance
                </Link>
              ),
              secondary:
                "Create multi-shift events, manage waitlists, QR check-in codes, walk-ins, and credit overrides",
              meta: "/admin/events",
              status: (
                <StatusLabel
                  tone={canManageEvents ? "approved" : "neutral"}
                  label={canManageEvents ? "Live · Edit" : "View Only"}
                />
              ),
              accentTone: "blue",
            },
            {
              id: "phase-4-semesters",
              primary: (
                <Link
                  href="/admin/semesters"
                  className="hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  Semesters & Requirement Rules
                </Link>
              ),
              secondary:
                "Configure active semesters and Electee / Active Member hour, event, point, and checklist rules",
              meta: "/admin/semesters",
              status: (
                <StatusLabel
                  tone={canEditProgress || canEdit ? "approved" : "neutral"}
                  label={canEditProgress || canEdit ? "Live · Edit" : "Read Only"}
                />
              ),
              accentTone: "blue",
            },
            {
              id: "phase-4-progress",
              primary: (
                <Link
                  href="/admin/progress"
                  className="hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  Chapter Progress Matrix & CSV Export
                </Link>
              ),
              secondary:
                "Track dual-stage Approved + Projected standings, toggle manual checklists, award ad-hoc credits, and export CSV",
              meta: "/admin/progress",
              status: (
                <StatusLabel
                  tone={canEditProgress ? "approved" : canSeeRoster ? "neutral" : "pending"}
                  label={canEditProgress ? "Live · Edit" : canSeeRoster ? "Read Only" : "Restricted"}
                />
              ),
              accentTone: "blue",
            },
            {
              id: "phase-5a-resumes",
              primary: (
                <Link
                  href="/admin/resumes"
                  className="hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  Corporate Résumé Book & Recruiter Share Links
                </Link>
              ),
              secondary:
                "Browse opted-in PDF résumés, download filtered ZIP packets, and manage expiring recruiter links",
              meta: "/admin/resumes",
              status: (
                <StatusLabel
                  tone={canEditResumes ? "approved" : "pending"}
                  label={canEditResumes ? "Live · Edit" : "Restricted"}
                />
              ),
              accentTone: "blue",
            },
            {
              id: "phase-5b-elections",
              primary: (
                <Link
                  href="/admin/elections"
                  className="hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  Officer Elections, Nominations & Secret Ballots
                </Link>
              ),
              secondary:
                "Run 2-week nominations with Apps Script email alerts, live secret ballots, tallies, and drop-downs",
              meta: "/admin/elections",
              status: (
                <StatusLabel
                  tone={canEditElections ? "approved" : "pending"}
                  label={canEditElections ? "Live · Edit" : "Restricted"}
                />
              ),
              accentTone: "blue",
            },
            {
              id: "phase-8-announcements",
              primary: (
                <Link
                  href="/admin/announcements"
                  className="hover:underline"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  Chapter Emailer &amp; Targeted Announcements
                </Link>
              ),
              secondary:
                "Send branded IEEE-HKN HTML broadcasts via BCC to Electees, Actives, Event Registrants, or incomplete electees",
              meta: "/admin/announcements",
              status: (
                <StatusLabel
                  tone={isMailerConfigured() ? "approved" : "pending"}
                  label={isMailerConfigured() ? "Live · Webhook" : "Configure Env"}
                />
              ),
              accentTone: "blue",
            },
          ]}
        />
      </HairlineSection>

      {profile.is_admin && (
        <HairlineSection
          eyebrow="Integrations"
          eyebrowTone="gold"
          title="Chapter Emailer Webhook"
        >
          <MailerTestCard
            configured={isMailerConfigured()}
            defaultRecipient={profile.email}
          />
        </HairlineSection>
      )}
    </div>
  );
}
