import { redirect } from "next/navigation";
import {
  createServerSupabaseClient,
  getCurrentProfile,
} from "@/lib/supabase/server";
import { canAccessAdminConsole, canEditSiteContent } from "@/lib/auth/policy";
import {
  getAllSiteContent,
  getChapterAwards,
  getImpactMetrics,
} from "@/lib/cms/queries";
import type { ProfessorAwardRow } from "@/app/admin/content/awards-actions";
import { HairlineSection } from "@/components/ui/hairline-section";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { ContentCmsEditor } from "@/components/admin/content-cms-editor";
import { HomepageMetricsAwardsEditor } from "@/components/admin/homepage-metrics-awards-editor";

export const dynamic = "force-dynamic";

export default async function AdminContentPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/admin/content");
  if (!canAccessAdminConsole(profile)) redirect("/admin");

  const [entries, metrics, awards, supabase] = await Promise.all([
    getAllSiteContent(),
    getImpactMetrics(true),
    getChapterAwards(true),
    createServerSupabaseClient(),
  ]);

  let professorAwards: ProfessorAwardRow[] = [];
  const awardStoryUrls: Record<string, string> = {};

  if (supabase) {
    try {
      const [{ data: profRows }, { data: awardStoryRows }] = await Promise.all([
        supabase
          .from("professor_of_the_year_awards")
          .select(
            "id, academic_year, professor_name, department, citation, story_url, sort_order, created_at"
          )
          .order("academic_year", { ascending: false })
          .order("sort_order", { ascending: true }),
        supabase.from("chapter_awards").select("id, story_url"),
      ]);
      if (Array.isArray(profRows)) {
        professorAwards = profRows as ProfessorAwardRow[];
      }
      if (Array.isArray(awardStoryRows)) {
        for (const row of awardStoryRows as Array<{
          id: string;
          story_url?: string | null;
        }>) {
          if (row.id && row.story_url) {
            awardStoryUrls[row.id] = row.story_url;
          }
        }
      }
    } catch {
      // Gracefully degrade if Wave 1 migration has not been applied yet
    }
  }

  const canEdit = canEditSiteContent(profile);
  const canEditProfessorAwards = Boolean(canEdit || profile.is_officer);

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Admin CMS · Full Site &amp; Homepage Editor
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Site Content &amp; Homepage Metrics
          </h1>
          <p className="text-sm text-slate-200">
            Update every homepage block, impact metric (e.g., EECS courses
            tutored &amp; annual service hours), chapter awards, Professor of
            the Year archive, Student Services, Requirements, and Corporate copy
            with zero code changes.
          </p>
        </div>
      </section>

      <AdminSubnav activePath="/admin/content" />

      <HairlineSection
        eyebrow="Homepage Stats & Honors"
        eyebrowTone="gold"
        title="Impact Metrics, Chapter Awards & Professor of the Year"
      >
        <HomepageMetricsAwardsEditor
          metrics={metrics}
          awards={awards}
          awardStoryUrls={awardStoryUrls}
          professorAwards={professorAwards}
          canEdit={canEdit}
          canEditProfessorAwards={canEditProfessorAwards}
        />
      </HairlineSection>

      <HairlineSection
        eyebrow="Markdown Sections"
        eyebrowTone="blue"
        title="Edit & Preview Live Page Copy"
      >
        <ContentCmsEditor entries={entries} canEdit={canEdit} />
      </HairlineSection>
    </div>
  );
}
