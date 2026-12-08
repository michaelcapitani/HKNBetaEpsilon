import { redirect } from "next/navigation";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canEditSiteContent, canManageProgress } from "@/lib/auth/policy";
import { loadAwardTracks, loadSemesters } from "@/lib/progress/queries";
import type { RequirementCategoryRow } from "@/lib/progress/types";
import { HairlineSection } from "@/components/ui/hairline-section";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { SemestersConsole } from "@/components/admin/semesters-console";

export const dynamic = "force-dynamic";

export default async function AdminSemestersPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login?next=/admin/semesters");
  }

  if (!canManageProgress(profile) && !canEditSiteContent(profile)) {
    return (
      <HairlineSection
        eyebrow="Access Restricted"
        eyebrowTone="scarlet"
        title="Semester Configuration Permissions Required"
      >
        <p className="max-w-xl text-sm" style={{ color: "var(--text-secondary)" }}>
          Admin, Member Manager, or Content Editor permissions are required to
          configure semesters and requirement rules.
        </p>
      </HairlineSection>
    );
  }

  const [semesters, awardTracks] = await Promise.all([
    loadSemesters(),
    loadAwardTracks(),
  ]);
  const supabase = await createServerSupabaseClient();
  let categories: RequirementCategoryRow[] = [];
  const officerCountsBySemester: Record<string, number> = {};

  if (supabase) {
    const [{ data: catData }, { data: leaderData }] = await Promise.all([
      supabase
        .from("requirement_categories")
        .select("*")
        .order("sort_order", { ascending: true }),
      supabase
        .from("leadership_entries")
        .select("semester_id")
        .eq("is_active", true),
    ]);
    categories = (catData ?? []) as RequirementCategoryRow[];
    for (const row of (leaderData ?? []) as Array<{ semester_id: string | null }>) {
      if (row.semester_id) {
        officerCountsBySemester[row.semester_id] =
          (officerCountsBySemester[row.semester_id] ?? 0) + 1;
      }
    }
  }

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Admin Console · Semesters &amp; Requirement Engine
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Semesters &amp; Requirement Rules
          </h1>
          <p className="max-w-2xl text-sm text-slate-200">
            Configure academic semesters, set the active term, link officer
            rosters, and define base or custom award requirement tracks.
          </p>
        </div>
      </section>

      <AdminSubnav activePath="/admin/semesters" />

      <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10">
        <SemestersConsole
          semesters={semesters}
          categories={categories}
          awardTracks={awardTracks}
          officerCountsBySemester={officerCountsBySemester}
        />
      </div>
    </div>
  );
}
