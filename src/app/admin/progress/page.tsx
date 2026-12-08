import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { canManageProgress, canViewRoster } from "@/lib/auth/policy";
import {
  loadAwardTracks,
  loadSemesters,
  loadTrackProgressMatrix,
} from "@/lib/progress/queries";
import { isRequirementTrack, type RequirementTrack } from "@/lib/progress/types";
import { HairlineSection } from "@/components/ui/hairline-section";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { ProgressMatrixConsole } from "@/components/admin/progress-matrix-console";

export const dynamic = "force-dynamic";

export default async function AdminProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string; track?: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login?next=/admin/progress");
  }

  if (!canViewRoster(profile)) {
    return (
      <HairlineSection
        eyebrow="Access Restricted"
        eyebrowTone="scarlet"
        title="Officer or Admin Permissions Required"
      >
        <p className="max-w-xl text-sm" style={{ color: "var(--text-secondary)" }}>
          Officer, Advisor, or Admin permissions are required to view the
          chapter-wide progress matrix.
        </p>
      </HairlineSection>
    );
  }

  const { semester: semesterSlug, track: queryTrack } = await searchParams;
  const semesters = await loadSemesters();
  const activeSemester =
    semesters.find((s) => s.slug === semesterSlug) ??
    semesters.find((s) => s.is_active) ??
    semesters[0];

  const track: RequirementTrack = isRequirementTrack(queryTrack)
    ? queryTrack
    : "electee_undergrad";

  const [{ categories, rows }, awardTracks] = activeSemester
    ? await Promise.all([
        loadTrackProgressMatrix({
          semesterId: activeSemester.id,
          track,
        }),
        loadAwardTracks(activeSemester.id),
      ])
    : [{ categories: [], rows: [] }, []];

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Admin Console · Chapter Progress Matrix
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Activity Matrix, Checklists & CSV Export
          </h1>
          <p className="max-w-2xl text-sm text-slate-200">
            Track Electee and Active Member requirements with dual-stage
            Approved + Projected totals, verify manual checklists, award ad-hoc
            credits, and export semester reports.
          </p>
        </div>
      </section>

      <AdminSubnav activePath="/admin/progress" />

      <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10">
        {activeSemester ? (
          <ProgressMatrixConsole
            semesters={semesters}
            activeSemester={activeSemester}
            track={track}
            awardTracks={awardTracks}
            categories={categories}
            rows={rows}
            canEdit={canManageProgress(profile)}
          />
        ) : (
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            Create an active semester in /admin/semesters to begin tracking
            chapter progress.
          </p>
        )}
      </div>
    </div>
  );
}
