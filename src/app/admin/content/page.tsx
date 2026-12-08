import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { canAccessAdminConsole, canEditSiteContent } from "@/lib/auth/policy";
import {
  getAllSiteContent,
  getChapterAwards,
  getImpactMetrics,
} from "@/lib/cms/queries";
import { HairlineSection } from "@/components/ui/hairline-section";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { ContentCmsEditor } from "@/components/admin/content-cms-editor";
import { HomepageMetricsAwardsEditor } from "@/components/admin/homepage-metrics-awards-editor";

export const dynamic = "force-dynamic";

export default async function AdminContentPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/admin/content");
  if (!canAccessAdminConsole(profile)) redirect("/admin");

  const [entries, metrics, awards] = await Promise.all([
    getAllSiteContent(),
    getImpactMetrics(true),
    getChapterAwards(true),
  ]);
  const canEdit = canEditSiteContent(profile);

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
            tutored &amp; annual service hours), chapter awards, Student
            Services, Requirements, and Corporate copy with zero code changes.
          </p>
        </div>
      </section>

      <AdminSubnav activePath="/admin/content" />

      <HairlineSection
        eyebrow="Homepage Stats & Honors"
        eyebrowTone="gold"
        title="Impact Metrics & Chapter Awards"
      >
        <HomepageMetricsAwardsEditor
          metrics={metrics}
          awards={awards}
          canEdit={canEdit}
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
