import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  createServerSupabaseClient,
  getCurrentProfile,
} from "@/lib/supabase/server";
import {
  formatMembershipStatus,
  isHknMember,
  needsElecteeOnboarding,
  type UserProfile,
} from "@/lib/auth/policy";
import type { ElecteeRequestRow } from "@/lib/members/types";
import type { MemberResumeRow } from "@/lib/resumes/types";
import { loadRecognitionForProfiles } from "@/lib/members/recognition";
import {
  loadMemberSemesterProgress,
  loadSemesters,
} from "@/lib/progress/queries";
import {
  formatRequirementTrack,
  resolveMemberProgressTrack,
} from "@/lib/progress/types";
import { StatusLabel } from "@/components/ui/status-label";
import { HairlineSection } from "@/components/ui/hairline-section";
import { ProfilePanelSkeleton } from "@/components/ui/section-skeleton";
import { ProfileEditorForm } from "@/components/profile/profile-editor-form";
import { ElecteeRequestCard } from "@/components/profile/electee-request-card";
import { ResumeUploadCard } from "@/components/profile/resume-upload-card";
import { ProfileTabsClient } from "@/components/profile/profile-tabs-client";
import { McpTokensCard } from "@/components/profile/mcp-tokens-card";
import type {
  McpAuditSummary,
  McpTokenSummary,
} from "@/app/profile/mcp-actions";
import { getSiteUrl } from "@/lib/seo/site-url";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Profile",
  robots: { index: false, follow: false },
};

async function SemesterProgressSnapshot({
  profile,
}: {
  profile: UserProfile;
}) {
  const semesters = await loadSemesters();
  const activeSemester =
    semesters.find((s) => s.is_active) ?? semesters[0] ?? null;

  if (!activeSemester) return null;

  const memberTrack = resolveMemberProgressTrack(profile);
  const progressData = await loadMemberSemesterProgress({
    semesterId: activeSemester.id,
    baseTrack: memberTrack,
    profile: {
      id: profile.id,
      full_name: profile.full_name,
      email: profile.email,
      uniqname: profile.uniqname,
      membership_status: profile.membership_status,
      electee_level: profile.electee_level ?? null,
    },
  });

  const semesterProgress = progressData.progress;
  if (!semesterProgress) return null;

  return (
    <div
      className="stream-reveal border p-5 space-y-4"
      style={{
        borderColor: "var(--border-rule)",
        backgroundColor: "var(--bg-surface)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className="font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            {activeSemester.name} · {formatRequirementTrack(memberTrack)}
          </span>
          <StatusLabel
            tone={
              semesterProgress.allComplete
                ? "approved"
                : semesterProgress.allProjectedComplete
                  ? "pending"
                  : "info"
            }
            label={
              semesterProgress.allComplete
                ? "All Requirements Complete"
                : semesterProgress.allProjectedComplete
                  ? "On Track (Signed Up)"
                  : `${semesterProgress.completedCount}/${semesterProgress.totalCategories} Complete`
            }
          />
        </div>
        <Link
          href="/progress"
          className="inline-flex min-h-[44px] items-center font-ui text-xs font-bold uppercase tracking-wider hover:underline"
          style={{ color: "var(--brand-ieee-blue)" }}
        >
          Open Full Tracker &amp; PDFs →
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {semesterProgress.categories.map((c) => (
          <span
            key={c.category.id}
            className="inline-flex items-center gap-1.5 border px-2.5 py-1 font-tech text-xs tabular-nums"
            style={{
              borderColor: c.isComplete
                ? "var(--status-approved)"
                : "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
            }}
          >
            <span>{c.category.name}:</span>
            <strong>
              {c.approved}/{c.target}
            </strong>
          </span>
        ))}
      </div>
    </div>
  );
}

export default async function ProfilePage() {
  const profile = await getCurrentProfile();

  if (!profile) {
    redirect("/login?next=/profile");
  }

  const hknMember = isHknMember(profile);
  const supabase = await createServerSupabaseClient();

  // Parallelize all independent profile queries in a single Promise.all
  const [
    latestRequestRes,
    ownResumeRes,
    recognitionMap,
    mcpTokensRes,
    mcpLogsRes,
  ] = await Promise.all([
    supabase && profile.membership_status === "umich_user"
      ? supabase
          .from("electee_requests")
          .select("*")
          .eq("profile_id", profile.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle<ElecteeRequestRow>()
      : Promise.resolve({ data: null }),
    supabase && hknMember
      ? supabase
          .from("member_resumes")
          .select("*")
          .eq("profile_id", profile.id)
          .maybeSingle<MemberResumeRow>()
      : Promise.resolve({ data: null }),
    loadRecognitionForProfiles([
      { id: profile.id, full_name: profile.full_name, email: profile.email },
    ]),
    supabase && hknMember
      ? supabase
          .from("mcp_tokens")
          .select(
            "id, name, token_prefix, access_mode, expires_at, last_used_at, revoked_at, created_at"
          )
          .eq("profile_id", profile.id)
          .order("created_at", { ascending: false })
          .returns<McpTokenSummary[]>()
          .then(
            (res) => (res.error ? { data: [] as McpTokenSummary[] } : res),
            () => ({ data: [] as McpTokenSummary[] })
          )
      : Promise.resolve({ data: [] as McpTokenSummary[] }),
    supabase && hknMember
      ? supabase
          .from("mcp_audit_logs")
          .select(
            "id, tool_name, is_write, status, summary, duration_ms, created_at"
          )
          .eq("profile_id", profile.id)
          .order("created_at", { ascending: false })
          .limit(20)
          .returns<McpAuditSummary[]>()
          .then(
            (res) => (res.error ? { data: [] as McpAuditSummary[] } : res),
            () => ({ data: [] as McpAuditSummary[] })
          )
      : Promise.resolve({ data: [] as McpAuditSummary[] }),
  ]);

  const latestRequest = latestRequestRes.data ?? null;
  const ownResume = ownResumeRes.data ?? null;
  const mcpTokens = mcpTokensRes.data ?? [];
  const mcpLogs = mcpLogsRes.data ?? [];
  const mcpEndpointUrl = `${getSiteUrl()}/api/mcp`;
  const recognition = recognitionMap.get(profile.id) ?? {
    awards: [],
    officerHistory: [],
  };

  const activeFlags = [
    profile.can_create_events && "Create Events",
    profile.can_approve_any_attendance && "Approve Attendance",
    profile.can_edit_content && "Edit CMS Content",
    profile.can_manage_members && "Manage Members",
    profile.can_manage_elections && "Manage Elections",
    profile.can_manage_resumes && "Manage Resumes",
    profile.can_manage_db_cafe && "Manage dB Cafe POS",
  ].filter(Boolean) as string[];

  const standingNode = (
    <HairlineSection
      eyebrow="Standing & Recognition"
      eyebrowTone="blue"
      title="Progress, Honors & Permissions"
    >
      <div className="space-y-6">
        {hknMember && (
          <Suspense
            fallback={<ProfilePanelSkeleton label="Loading semester standing" />}
          >
            <SemesterProgressSnapshot profile={profile} />
          </Suspense>
        )}

        <div className="grid gap-6 sm:grid-cols-2">
          <div
            className="border p-5 space-y-3"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <div
              className="font-tech text-xs font-bold uppercase tracking-wider tabular-nums"
              style={{ color: "var(--brand-gold-ink)" }}
            >
              Awards ({recognition.awards.length})
            </div>
            {recognition.awards.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                None recorded yet.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {recognition.awards.map((award) => (
                  <span
                    key={award.id}
                    title={award.description || undefined}
                    className="inline-flex items-center gap-1.5 border px-2.5 py-1 text-xs"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  >
                    <span className="font-ui font-semibold">{award.title}</span>
                    {award.term && (
                      <span
                        className="font-tech text-xs uppercase tabular-nums"
                        style={{ color: "var(--brand-ieee-blue)" }}
                      >
                        {award.term}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div
            className="border p-5 space-y-3"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <div
              className="font-tech text-xs font-bold uppercase tracking-wider tabular-nums"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Leadership History ({recognition.officerHistory.length})
            </div>
            {recognition.officerHistory.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                None recorded yet.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {recognition.officerHistory.map((pos) => (
                  <span
                    key={pos.id}
                    title={pos.notes || undefined}
                    className="inline-flex items-center gap-1.5 border px-2.5 py-1 text-xs"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  >
                    <span className="font-ui font-semibold">{pos.role_title}</span>
                    {pos.term && (
                      <span
                        className="font-tech text-xs uppercase tabular-nums"
                        style={{ color: "var(--brand-ieee-blue)" }}
                      >
                        {pos.term}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div
          className="border p-5 space-y-2"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <div className="font-tech text-xs font-bold uppercase tracking-wider">
            Delegated Officer / Admin Flags
          </div>
          {activeFlags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {activeFlags.map((flag) => (
                <span
                  key={flag}
                  className="border px-2 py-0.5 font-tech text-xs"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  {flag}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Standard member permissions.
            </p>
          )}
        </div>
      </div>
    </HairlineSection>
  );

  const privacySummaryNode = (
    <div
      className="border p-5 space-y-2 max-w-xl"
      style={{ borderColor: "var(--border-rule)" }}
    >
      <div className="font-tech text-xs font-bold uppercase tracking-wider">
        Directory Contact Visibility
      </div>
      <div>
        <StatusLabel
          tone={profile.open_to_contact ? "approved" : "neutral"}
          label={
            profile.open_to_contact
              ? "Contact Opt-In Enabled"
              : "Private (Do Not Contact)"
          }
        />
      </div>
      <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
        Update contact visibility and course listings in the{" "}
        <strong>Profile &amp; Courses</strong> tab.
      </p>
    </div>
  );

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-3">
            <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
              Member Account &amp; Directory Profile
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-normal text-balance">
              {profile.full_name || profile.uniqname || profile.email}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="border border-white/25 px-2.5 py-1 font-tech uppercase tracking-wider">
                {formatMembershipStatus(profile.membership_status)}
              </span>
              {profile.is_officer && (
                <span className="bg-[#FFC72C] px-2.5 py-1 font-tech font-bold uppercase tracking-wider text-[#002855]">
                  {profile.officer_title || "Officer"}
                </span>
              )}
              {profile.is_admin && (
                <span className="border border-[#FFC72C] px-2.5 py-1 font-tech uppercase tracking-wider text-[#FFC72C]">
                  Admin
                </span>
              )}
              {profile.is_advisor &&
                !(
                  profile.is_officer &&
                  /\badvisor\b/i.test(profile.officer_title ?? "")
                ) && (
                <span className="border border-white/40 px-2.5 py-1 font-tech uppercase tracking-wider">
                  Advisor
                </span>
              )}
              <span className="font-tech text-slate-300">{profile.email}</span>
            </div>
          </div>

          {hknMember && (
            <Link
              href="/progress"
              className="inline-flex min-h-[44px] shrink-0 items-center bg-[#FFC72C] px-4 font-ui text-xs font-bold uppercase tracking-wider text-[#002855] hover:opacity-90"
            >
              View My Progress →
            </Link>
          )}
        </div>
      </section>

      {(needsElecteeOnboarding(profile) ||
        profile.membership_status === "umich_user") && (
        <div className="mx-auto w-full px-4 pt-8 sm:px-6 lg:px-10 xl:px-14 space-y-6">
          {needsElecteeOnboarding(profile) && (
            <div
              className="flex flex-wrap items-center justify-between gap-4 border-l-4 p-4"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--brand-gold)",
              }}
            >
              <div className="space-y-1">
                <div className="font-tech text-xs font-bold uppercase tracking-wider">
                  Action Needed · Electee Onboarding
                </div>
                <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                  Finish your guided Electee onboarding profile to appear
                  cleanly in the chapter directory.
                </p>
              </div>
              <Link
                href="/onboarding"
                className="inline-flex min-h-[44px] items-center bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
              >
                Start Onboarding →
              </Link>
            </div>
          )}

          {profile.membership_status === "umich_user" && (
            <ElecteeRequestCard profile={profile} latestRequest={latestRequest} />
          )}
        </div>
      )}

      <ProfileTabsClient
        isHknMember={hknMember}
        profileEditorNode={<ProfileEditorForm profile={profile} mode="profile" />}
        privacySummaryNode={privacySummaryNode}
        resumeCardNode={
          hknMember ? (
            <ResumeUploadCard profileId={profile.id} resume={ownResume} />
          ) : null
        }
        standingNode={standingNode}
        mcpAccessNode={
          hknMember ? (
            <McpTokensCard
              initialTokens={mcpTokens}
              recentLogs={mcpLogs}
              mcpEndpointUrl={mcpEndpointUrl}
              isOfficer={Boolean(profile.is_officer || profile.is_admin)}
            />
          ) : null
        }
      />
    </div>
  );
}
