import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Award } from "lucide-react";
import { getCurrentProfile } from "@/lib/supabase/server";
import {
  formatMembershipStatus,
  isHknMember,
  type UserProfile,
} from "@/lib/auth/policy";
import {
  formatAcademicStage,
  isTutoringEligibleCourse,
  resolveAcademicStage,
} from "@/lib/profile/options";
import {
  loadMemberSemesterProgress,
  loadSemesters,
} from "@/lib/progress/queries";
import {
  formatRequirementTrack,
  isBaseRequirementTrack,
  REQUIREMENT_TRACK_OPTIONS,
  resolveMemberProgressTrack,
  type BaseRequirementTrack,
  type CategoryProgressSummary,
} from "@/lib/progress/types";
import { DualProgressBar } from "@/components/ui/dual-progress-bar";
import { StatusLabel } from "@/components/ui/status-label";
import { HairlineSection } from "@/components/ui/hairline-section";
import { DisclosureRow } from "@/components/ui/disclosure-row";
import { LedgerSkeleton } from "@/components/ui/section-skeleton";
import { RequirementSubmissionUpload } from "@/components/progress/requirement-submission-upload";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Progress",
  robots: { index: false, follow: false },
};

function getCategoryEventsHref(
  category: CategoryProgressSummary["category"]
): string {
  if (category.feature_hook === "tutoring") return "/events?type=tutoring";
  if (category.feature_hook === "db_cafe") return "/events?type=db_cafe";

  const key = `${category.slug} ${category.parent_slug ?? ""} ${category.name}`.toLowerCase();
  if (/tutor|advis/.test(key)) return "/events?type=tutoring";
  if (/db[_\s-]?cafe|cafe/.test(key)) return "/events?type=db_cafe";
  if (/service|volunteer|outreach/.test(key)) return "/events?type=service";
  if (/professional|corporate|career|tech\s*talk|resume|networking/.test(key)) {
    return "/events?type=professional";
  }
  if (/social|mixer|banquet|game/.test(key)) return "/events?type=social";
  if (/electee|initiation|interview/.test(key)) return "/events?type=electee";
  if (/general|meeting|gm\b/.test(key)) return "/events?type=general";
  return "/events";
}

function CategoryProgressRow({
  summary,
  semesterId,
}: {
  summary: CategoryProgressSummary;
  semesterId: string;
}) {
  return (
    <div className="space-y-3 py-2">
      <DualProgressBar
        title={summary.category.name}
        approved={summary.approved}
        projected={summary.projected}
        target={summary.target}
        unit={
          summary.category.unit === "checklist" ? "check" : summary.category.unit
        }
        helperText={
          [
            summary.category.description,
            summary.category.parent_slug
              ? `Also counts toward ${summary.category.parent_slug} requirements.`
              : null,
            summary.category.feature_hook === "tutoring"
              ? "Tutoring shifts appear on /tutoring."
              : summary.category.feature_hook === "db_cafe"
                ? "dB Cafe shifts unlock the /db-cafe/pos register."
                : null,
          ]
            .filter(Boolean)
            .join(" ") || undefined
        }
        action={
          summary.category.unit !== "checklist" && !summary.isComplete ? (
            <Link
              href={getCategoryEventsHref(summary.category)}
              className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap font-ui text-xs font-bold uppercase tracking-wider hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Browse Events →
            </Link>
          ) : undefined
        }
      />

      {(summary.category.requires_pdf_upload ||
        (summary.category.unit === "checklist" &&
          /exam/i.test(summary.category.name))) && (
        <RequirementSubmissionUpload
          semesterId={semesterId}
          categoryId={summary.category.id}
          categoryName={summary.category.name}
          submission={summary.submission ?? null}
          verified={summary.manualChecked}
        />
      )}

      {(summary.approvedEvents.length > 0 ||
        summary.projectedEvents.length > 0 ||
        (summary.waitlistedEvents?.length ?? 0) > 0 ||
        summary.adhocEntries.length > 0 ||
        summary.manualChecked) && (
        <div
          className="mb-4 ml-1 space-y-1.5 border-l-2 pl-4 text-xs tabular-nums"
          style={{ borderColor: "var(--border-rule)" }}
        >
          {summary.manualChecked && (
            <div className="flex items-center justify-between gap-2">
              <span>Verified on officer checklist</span>
              <StatusLabel tone="approved" label="Verified" />
            </div>
          )}
          {summary.approvedEvents.map((e) => (
            <div
              key={e.registration_id}
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <Link href={`/events/${e.event_id}`} className="hover:underline">
                {e.event_title} ({e.shift_label})
              </Link>
              <StatusLabel
                tone="approved"
                label={`+${e.effective_credits} approved`}
              />
            </div>
          ))}
          {summary.projectedEvents.map((e) => (
            <div
              key={e.registration_id}
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <Link
                href={`/events/${e.event_id}`}
                className="hover:underline"
                style={{ color: "var(--text-secondary)" }}
              >
                {e.event_title} ({e.shift_label})
              </Link>
              <StatusLabel
                tone="pending"
                label={`+${e.effective_credits} signed up`}
              />
            </div>
          ))}
          {(summary.waitlistedEvents ?? []).map((e) => (
            <div
              key={e.registration_id}
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <Link
                href={`/events/${e.event_id}`}
                className="hover:underline"
                style={{ color: "var(--text-muted)" }}
              >
                {e.event_title} ({e.shift_label})
              </Link>
              <StatusLabel tone="neutral" label="Waitlisted (not projected)" />
            </div>
          ))}
          {summary.adhocEntries.map((a) => (
            <div
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <span>Officer credit: {a.reason}</span>
              <StatusLabel tone="info" label={`+${Number(a.credits)} ad-hoc`} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

async function ProgressDetailsStream({
  profile,
  semesterId,
  track,
}: {
  profile: UserProfile;
  semesterId: string;
  track: BaseRequirementTrack;
}) {
  const { progress, awardTracksProgress } = await loadMemberSemesterProgress({
    semesterId,
    baseTrack: track,
    profile: {
      id: profile.id,
      full_name: profile.full_name,
      email: profile.email,
      uniqname: profile.uniqname,
      membership_status: profile.membership_status,
      electee_level: profile.electee_level ?? null,
    },
  });

  if (!progress) {
    return (
      <div
        className="border p-8 text-center text-sm"
        style={{
          borderColor: "var(--border-rule)",
          color: "var(--text-muted)",
        }}
      >
        No requirement categories configured for this semester and track yet.
      </div>
    );
  }

  const pendingCategories = progress.categories.filter((c) => !c.isComplete);
  const completedCategories = progress.categories.filter((c) => c.isComplete);
  const anyAwardEarned = awardTracksProgress.some((a) => a.earned);

  return (
    <div className="stream-reveal space-y-8">
      {/* Standing Summary Banner */}
      <div
        className="flex flex-wrap items-center justify-between gap-4 border-l-4 p-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: progress.allComplete
            ? "var(--status-approved)"
            : "var(--brand-gold)",
        }}
      >
        <div className="space-y-0.5">
          <div className="font-tech text-xs font-bold uppercase tracking-wider">
            Standing ({formatRequirementTrack(track)})
          </div>
          <div className="font-ui text-sm font-bold tabular-nums">
            {progress.allComplete
              ? "All semester requirements complete"
              : progress.allProjectedComplete
                ? "On track with signed-up shifts"
                : `${progress.completedCount} of ${progress.totalCategories} categories complete`}
          </div>
        </div>
        <StatusLabel
          tone={
            progress.allComplete
              ? "approved"
              : progress.allProjectedComplete
                ? "pending"
                : "info"
          }
          label={
            progress.allComplete
              ? "Complete"
              : progress.allProjectedComplete
                ? "On Track"
                : "In Progress"
          }
        />
      </div>

      {/* Incomplete / Active Categories ("Up Next") */}
      {progress.categories.length > 0 ? (
        <div className="space-y-6">
          {pendingCategories.length > 0 && (
            <div className="space-y-3">
              <div
                className="font-tech text-xs font-bold uppercase tracking-wider tabular-nums"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                Up Next ({pendingCategories.length})
              </div>
              <div
                className="divide-y border-t border-b"
                style={{ borderColor: "var(--border-rule)" }}
              >
                {pendingCategories.map((summary) => (
                  <CategoryProgressRow
                    key={summary.category.id}
                    summary={summary}
                    semesterId={semesterId}
                  />
                ))}
              </div>
            </div>
          )}

          {completedCategories.length > 0 && (
            <DisclosureRow
              label="Completed Categories"
              badge={`${completedCategories.length} done`}
              defaultOpen={pendingCategories.length === 0}
            >
              <div
                className="divide-y"
                style={{ borderColor: "var(--border-rule)" }}
              >
                {completedCategories.map((summary) => (
                  <CategoryProgressRow
                    key={summary.category.id}
                    summary={summary}
                    semesterId={semesterId}
                  />
                ))}
              </div>
            </DisclosureRow>
          )}
        </div>
      ) : (
        <div
          className="border p-8 text-center text-sm"
          style={{
            borderColor: "var(--border-rule)",
            color: "var(--text-muted)",
          }}
        >
          No requirement categories configured for this semester and track yet.
        </div>
      )}

      {/* Optional Award Tracks inside Progressive Disclosure */}
      {awardTracksProgress.length > 0 && (
        <DisclosureRow
          label="Optional Award Tracks & Distinctions"
          badge={`${awardTracksProgress.length} tracks`}
          defaultOpen={anyAwardEarned}
        >
          <div className="space-y-6">
            {awardTracksProgress.map(
              ({ award, progress: awardProg, baseComplete, earned, onTrack }) => (
                <div
                  key={award.id}
                  className="border border-t-2 p-5 space-y-4"
                  style={{
                    borderColor: "var(--border-rule)",
                    borderTopColor: "var(--brand-gold)",
                    backgroundColor: "var(--bg-surface)",
                  }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider" style={{ color: "var(--brand-gold-ink)" }}>
                        <Award className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Distinction Track</span>
                      </div>
                      <h3 className="font-editorial text-xl">{award.name}</h3>
                      {award.description && (
                        <p
                          className="max-w-[75ch] text-xs leading-relaxed"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {award.description}
                        </p>
                      )}
                    </div>
                    <StatusLabel
                      tone={earned ? "approved" : onTrack ? "pending" : "neutral"}
                      label={
                        earned
                          ? "Award Earned"
                          : onTrack
                            ? "On Track"
                            : "In Progress"
                      }
                    />
                  </div>

                  {award.requires_base_completion && (
                    <div
                      className="flex items-center justify-between gap-2 border px-3 py-2 text-xs"
                      style={{
                        borderColor: "var(--border-rule)",
                        backgroundColor: "var(--bg-canvas)",
                      }}
                    >
                      <span className="font-ui font-semibold">
                        Prerequisite: Complete all {formatRequirementTrack(track)}{" "}
                        requirements
                      </span>
                      <StatusLabel
                        tone={baseComplete ? "approved" : "pending"}
                        label={baseComplete ? "Complete" : "In Progress"}
                      />
                    </div>
                  )}

                  {awardProg.categories.length > 0 && (
                    <div
                      className="divide-y border-t border-b"
                      style={{
                        borderColor: "var(--border-rule)",
                        backgroundColor: "var(--bg-canvas)",
                      }}
                    >
                      {awardProg.categories.map((summary) => (
                        <div key={summary.category.id} className="px-4 py-2 space-y-2">
                          <DualProgressBar
                            title={summary.category.name}
                            approved={summary.approved}
                            projected={summary.projected}
                            target={summary.target}
                            unit={
                              summary.category.unit === "checklist"
                                ? "check"
                                : summary.category.unit
                            }
                            helperText={summary.category.description || undefined}
                          />
                          {summary.category.requires_pdf_upload && (
                            <RequirementSubmissionUpload
                              semesterId={semesterId}
                              categoryId={summary.category.id}
                              categoryName={summary.category.name}
                              submission={summary.submission ?? null}
                              verified={summary.manualChecked}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            )}
          </div>
        </DisclosureRow>
      )}
    </div>
  );
}

export default async function MyProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string; track?: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login?next=/progress");
  }

  if (!isHknMember(profile)) {
    return (
      <HairlineSection
        eyebrow="IEEE-HKN Members Only"
        eyebrowTone="blue"
        title="Activity Progress Tracking"
      >
        <p className="max-w-xl text-sm" style={{ color: "var(--text-secondary)" }}>
          Activity tracking is available to Beta Epsilon Electees and Active
          Members. If you were invited to elect this semester, submit an electee
          verification request from your{" "}
          <Link
            href="/profile"
            className="underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Profile
          </Link>
          .
        </p>
      </HairlineSection>
    );
  }

  const [{ semester: semesterSlug, track: queryTrack }, semesters] =
    await Promise.all([searchParams, loadSemesters()]);

  const activeSemester =
    semesters.find((s) => s.slug === semesterSlug) ??
    semesters.find((s) => s.is_active) ??
    semesters[0];

  const canSwitchTracks = Boolean(profile.is_admin || profile.is_advisor);
  const defaultTrack = resolveMemberProgressTrack(profile);
  const track =
    canSwitchTracks && isBaseRequirementTrack(queryTrack)
      ? queryTrack
      : defaultTrack;

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-4">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            IEEE-HKN Beta Epsilon · Activity Tracker
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1">
              <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
                My Semester Progress
              </h1>
              <p className="text-sm text-slate-200">
                {profile.full_name || profile.uniqname || profile.email} ·{" "}
                {formatMembershipStatus(profile.membership_status)} ·{" "}
                {activeSemester?.name ?? "No Active Semester"}
              </p>
            </div>

            <Link
              href="/profile"
              className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap border border-white/35 px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-white/10"
            >
              Edit Profile &amp; Courses →
            </Link>
          </div>
        </div>
      </section>

      {/* Connected Profile Context Strip */}
      <section
        className="border-b"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="mx-auto flex w-full max-w-[1680px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-10 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>
              <strong style={{ color: "var(--text-primary)" }}>Stage:</strong>{" "}
              <span style={{ color: "var(--text-secondary)" }}>
                {formatAcademicStage(
                  resolveAcademicStage(
                    profile.academic_stage,
                    profile.membership_status,
                    profile.electee_level
                  )
                )}
              </span>
            </span>
            {profile.major && (
              <span>
                <strong style={{ color: "var(--text-primary)" }}>Field:</strong>{" "}
                <span style={{ color: "var(--text-secondary)" }}>
                  {profile.major}
                </span>
              </span>
            )}
            <span>
              <strong style={{ color: "var(--text-primary)" }}>
                Tutoring Courses:
              </strong>{" "}
              <span
                className="tabular-nums"
                style={{ color: "var(--text-secondary)" }}
              >
                {(profile.eecs_courses_taken ?? profile.tutoring_courses ?? []).filter(
                  isTutoringEligibleCourse
                ).length}{" "}
                eligible EECS courses on profile
              </span>
            </span>
          </div>
          <Link
            href="/profile"
            className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap font-ui text-xs font-bold uppercase tracking-wider hover:underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Update Track / EECS Courses / Résumé →
          </Link>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-8">
        {/* Semester & Track Switcher */}
        <div
          className="flex flex-wrap items-center justify-between gap-4 border-b pb-4"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <div className="flex flex-wrap items-center gap-2">
            {semesters.map((sem) => {
              const isSelected = sem.id === activeSemester?.id;
              return (
                <Link
                  key={sem.id}
                  href={`/progress?semester=${sem.slug}&track=${track}`}
                  className="inline-flex min-h-[44px] items-center border px-3 font-ui text-xs font-bold uppercase tracking-wider"
                  style={{
                    borderColor: isSelected
                      ? "var(--brand-gold)"
                      : "var(--border-rule)",
                    backgroundColor: isSelected
                      ? "var(--bg-surface)"
                      : "transparent",
                    color: isSelected
                      ? "var(--text-primary)"
                      : "var(--text-muted)",
                  }}
                >
                  {sem.name}
                  {sem.is_active ? " · Active" : ""}
                </Link>
              );
            })}
          </div>

          {canSwitchTracks ? (
            <div className="flex flex-wrap items-center gap-2">
              {REQUIREMENT_TRACK_OPTIONS.map((opt) => (
                <Link
                  key={opt.value}
                  href={`/progress?semester=${activeSemester?.slug ?? ""}&track=${opt.value}`}
                  className="inline-flex min-h-[44px] items-center border px-3 font-tech text-xs font-bold uppercase"
                  style={{
                    borderColor:
                      track === opt.value
                        ? "var(--brand-ieee-blue)"
                        : "var(--border-rule)",
                    color:
                      track === opt.value
                        ? "var(--brand-ieee-blue)"
                        : "var(--text-muted)",
                  }}
                >
                  {opt.shortLabel}
                </Link>
              ))}
            </div>
          ) : (
            <div
              className="inline-flex min-h-[44px] items-center border px-3 font-tech text-xs font-bold uppercase"
              style={{
                borderColor: "var(--brand-ieee-blue)",
                color: "var(--brand-ieee-blue)",
              }}
            >
              {formatRequirementTrack(track)} Track
            </div>
          )}
        </div>

        {/* Dual-Stage Progress Legend */}
        <div
          className="flex flex-wrap items-center gap-6 text-xs"
          style={{ color: "var(--text-secondary)" }}
        >
          <span className="inline-flex items-center gap-2">
            <span
              className="inline-block h-3 w-6"
              style={{ backgroundColor: "var(--bar-approved)" }}
            />
            <strong>Approved</strong> (confirmed by event organizer or officer)
          </span>
          <span className="inline-flex items-center gap-2">
            <span
              className="inline-block h-3 w-6"
              style={{ background: "var(--bar-projected)" }}
            />
            <strong>Projected</strong> (signed-up upcoming shifts pending approval)
          </span>
        </div>

        {activeSemester ? (
          <Suspense
            fallback={<LedgerSkeleton rows={5} label="Loading semester progress" />}
          >
            <ProgressDetailsStream
              profile={profile}
              semesterId={activeSemester.id}
              track={track}
            />
          </Suspense>
        ) : (
          <div
            className="border p-8 text-center text-sm"
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--text-muted)",
            }}
          >
            No active semester configured yet.
          </div>
        )}
      </div>
    </div>
  );
}
