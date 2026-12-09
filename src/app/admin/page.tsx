import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CalendarPlus,
  Coffee,
  Mail,
  BarChart3,
} from "lucide-react";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import {
  canAccessAdminConsole,
  canCreateEvents,
  canEditSiteContent,
  canManageDbCafe,
  canManageElections,
  canManageMembers,
  canManageNationals,
  canManagePhotocomp,
  canManageProgress,
  canManageResumes,
  canViewRoster,
} from "@/lib/auth/policy";
import { HairlineSection } from "@/components/ui/hairline-section";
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

  const perms = {
    members: canManageMembers(profile) || canViewRoster(profile),
    manageMembers: canManageMembers(profile),
    events: canCreateEvents(profile),
    progress: canManageProgress(profile),
    resumes: canManageResumes(profile),
    elections: canManageElections(profile),
    content: canEditSiteContent(profile),
    dbCafe: canManageDbCafe(profile),
    photocomp: canManagePhotocomp(profile),
    nationals: canManageNationals(profile),
  };

  const supabase = await createServerSupabaseClient();
  let pendingRequests = 0;
  let pendingSubmissions = 0;
  let pendingAttendance = 0;
  let openVotes = 0;
  let activeSemesterName = "Current Term";

  if (supabase) {
    const [semRes, reqRes, subRes, attRes, elecRes, pollRes] =
      await Promise.all([
        supabase
          .from("semesters")
          .select("name")
          .eq("is_active", true)
          .maybeSingle(),
        perms.manageMembers
          ? supabase
              .from("electee_requests")
              .select("id", { count: "exact", head: true })
              .eq("status", "pending")
          : Promise.resolve({ count: 0 }),
        perms.progress
          ? supabase
              .from("requirement_submissions")
              .select("id", { count: "exact", head: true })
              .eq("status", "pending")
          : Promise.resolve({ count: 0 }),
        perms.events
          ? supabase
              .from("event_registrations")
              .select("id", { count: "exact", head: true })
              .eq("attendance_status", "pending")
              .eq("rsvp_status", "registered")
          : Promise.resolve({ count: 0 }),
        perms.elections
          ? supabase
              .from("elections")
              .select("id", { count: "exact", head: true })
              .in("status", ["nominations_open", "voting_open"])
          : Promise.resolve({ count: 0 }),
        perms.elections
          ? supabase
              .from("polls")
              .select("id", { count: "exact", head: true })
              .eq("status", "open")
          : Promise.resolve({ count: 0 }),
      ]);

    if (semRes.data?.name) activeSemesterName = String(semRes.data.name);
    pendingRequests = reqRes.count ?? 0;
    pendingSubmissions = subRes.count ?? 0;
    pendingAttendance = attRes.count ?? 0;
    openVotes = (elecRes.count ?? 0) + (pollRes.count ?? 0);
  }

  const attentionItems = [
    perms.manageMembers && pendingRequests > 0
      ? {
          href: "/admin/members",
          label: "Pending Electee Requests",
          count: pendingRequests,
          cta: "Review Queue →",
          tone: "var(--brand-gold)",
        }
      : null,
    perms.progress && pendingSubmissions > 0
      ? {
          href: "/admin/progress",
          label: "Pending Requirement PDFs",
          count: pendingSubmissions,
          cta: "Verify Submissions →",
          tone: "var(--brand-ieee-blue)",
        }
      : null,
    perms.events && pendingAttendance > 0
      ? {
          href: "/admin/events",
          label: "Registrations Awaiting Attendance",
          count: pendingAttendance,
          cta: "Approve Attendance →",
          tone: "var(--brand-scarlet)",
        }
      : null,
    perms.elections && openVotes > 0
      ? {
          href: "/admin/elections",
          label: "Open Elections & Polls",
          count: openVotes,
          cta: "Manage Voting →",
          tone: "var(--brand-ieee-blue)",
        }
      : null,
  ].filter(Boolean) as Array<{
    href: string;
    label: string;
    count: number;
    cta: string;
    tone: string;
  }>;

  const moduleGroups = [
    {
      title: "People & Progress",
      items: [
        perms.members && {
          href: "/admin/members",
          title: "Members & Roles",
          desc: "Roster, officer permissions, electee requests & CSV import.",
        },
        perms.progress && {
          href: "/admin/progress",
          title: "Progress Matrix",
          desc: "Electee & active credit matrix, PDF verification & CSV export.",
        },
        perms.progress && {
          href: "/admin/semesters",
          title: "Semesters & Rules",
          desc: "Active semester, requirement categories & award tracks.",
        },
      ].filter(Boolean) as Array<{ href: string; title: string; desc: string }>,
    },
    {
      title: "Events & Voting",
      items: [
        perms.events && {
          href: "/admin/events",
          title: "Events & Shifts",
          desc: "Create multi-shift events, QR check-in codes & attendance.",
        },
        perms.elections && {
          href: "/admin/elections",
          title: "Voting & Elections",
          desc: "Chapter polls, officer nominations & secret ballots.",
        },
      ].filter(Boolean) as Array<{ href: string; title: string; desc: string }>,
    },
    {
      title: "Services & External",
      items: [
        perms.resumes && {
          href: "/admin/resumes",
          title: "Corporate Résumés",
          desc: "Opt-in résumé book, ZIP packets & expiring recruiter links.",
        },
        perms.content && {
          href: "/admin/sponsors",
          title: "Corporate Sponsors",
          desc: "Manage corporate partners & event host logos.",
        },
        (perms.dbCafe || perms.content) && {
          href: "/admin/db-cafe",
          title: "dB Cafe & POS",
          desc: "Edit cafe hours, menu pricing, inventory & register access.",
        },
        perms.photocomp && {
          href: "/admin/photocomp",
          title: "Photocomp",
          desc: "Manage photo rounds, moderation, winners & ZIP exports.",
        },
        perms.nationals && {
          href: "/admin/nationals",
          title: "Nationals Hub",
          desc: "14-day Activity Reports, Annual Rollup, Induction CSV & vTools.",
        },
      ].filter(Boolean) as Array<{ href: string; title: string; desc: string }>,
    },
    {
      title: "Website & Communications",
      items: [
        perms.manageMembers && {
          href: "/admin/announcements",
          title: "Announcements",
          desc: "Send targeted HTML email broadcasts to chapter segments.",
        },
        perms.content && {
          href: "/admin/content",
          title: "Content & Awards CMS",
          desc: "Edit public pages, homepage impact metrics & chapter awards.",
        },
        perms.content && {
          href: "/admin/leadership",
          title: "Leadership Roster",
          desc: "Update Executive Board, committee chairs & advisors.",
        },
      ].filter(Boolean) as Array<{ href: string; title: string; desc: string }>,
    },
  ].filter((g) => g.items.length > 0);

  return (
    <div>
      {/* Compact Console Header */}
      <section
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto flex w-full flex-wrap items-end justify-between gap-4 px-4 py-6 sm:px-6 lg:px-10">
          <div className="space-y-1">
            <div
              className="font-tech text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Officer Console · {activeSemesterName}
            </div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-normal">
              Chapter Dashboard
            </h1>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            {perms.events && (
              <Link
                href="/admin/events"
                className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-4 font-ui text-xs font-semibold text-white transition-colors hover:bg-[#001B3A]"
              >
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                <span>Create Event</span>
              </Link>
            )}
            {perms.manageMembers && (
              <Link
                href="/admin/announcements"
                className="inline-flex min-h-[44px] items-center gap-2 border px-4 font-ui text-xs font-semibold hover:bg-[var(--bg-canvas)]"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span>Send Announcement</span>
              </Link>
            )}
            {perms.dbCafe && (
              <Link
                href="/db-cafe/pos"
                className="inline-flex min-h-[44px] items-center gap-2 border px-4 font-ui text-xs font-semibold hover:bg-[var(--bg-canvas)]"
                style={{
                  borderColor: "var(--brand-gold)",
                  color: "var(--brand-gold-ink)",
                }}
              >
                <Coffee className="h-4 w-4" aria-hidden="true" />
                <span>Launch POS</span>
              </Link>
            )}
            {perms.progress && (
              <Link
                href="/admin/progress"
                className="inline-flex min-h-[44px] items-center gap-2 border px-4 font-ui text-xs font-semibold hover:bg-[var(--bg-canvas)]"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
                <span>Progress Matrix</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto w-full space-y-10 px-4 py-8 sm:px-6 lg:px-10">
        {/* Needs Attention Queue */}
        {attentionItems.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider">
              <AlertCircle
                className="h-4 w-4"
                style={{ color: "var(--brand-gold-ink)" }}
                aria-hidden="true"
              />
              <span>Needs Attention</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {attentionItems.map((item) => (
                <Link
                  key={item.href + item.label}
                  href={item.href}
                  className="flex flex-col justify-between border border-t-2 p-4 transition-colors hover:bg-[var(--bg-surface)]"
                  style={{
                    borderColor: "var(--border-rule)",
                    borderTopColor: item.tone,
                  }}
                >
                  <div className="space-y-1">
                    <div
                      className="font-tech text-2xl font-bold tabular-nums"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {item.count}
                    </div>
                    <div className="font-ui text-sm font-semibold">
                      {item.label}
                    </div>
                  </div>
                  <div
                    className="mt-3 font-ui text-xs font-semibold"
                    style={{ color: "var(--brand-ieee-blue)" }}
                  >
                    {item.cta}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Role-Filtered Module Directory */}
        <section className="space-y-8">
          {moduleGroups.map((group) => (
            <div key={group.title} className="space-y-3">
              <h2 className="font-editorial text-xl font-normal">
                {group.title}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {group.items.map((mod) => (
                  <Link
                    key={mod.href}
                    href={mod.href}
                    className="group flex flex-col justify-between border p-5 transition-colors hover:bg-[var(--bg-surface)]"
                    style={{ borderColor: "var(--border-rule)" }}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-ui text-sm font-bold group-hover:underline">
                          {mod.title}
                        </span>
                        <ArrowRight
                          className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5"
                          style={{ color: "var(--brand-ieee-blue)" }}
                          aria-hidden="true"
                        />
                      </div>
                      <p
                        className="text-xs leading-relaxed"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {mod.desc}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* System Diagnostics (Admin / Advisor only, collapsible) */}
        {(profile.is_admin || profile.is_advisor) && (
          <details
            className="border-t pt-6"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <summary className="cursor-pointer font-ui text-sm font-semibold select-none">
              System &amp; Mailer Diagnostics (Admin / Advisor)
            </summary>
            <div className="mt-4 max-w-2xl">
              <MailerTestCard
                configured={isMailerConfigured()}
                defaultRecipient={profile.email}
              />
            </div>
          </details>
        )}
      </div>
    </div>
  );
}
