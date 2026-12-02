import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { canAccessAdminConsole, canEditSiteContent } from "@/lib/auth/policy";
import { getAllSiteContent } from "@/lib/cms/queries";
import { HairlineSection } from "@/components/ui/hairline-section";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { ContentCmsEditor } from "@/components/admin/content-cms-editor";

export const dynamic = "force-dynamic";

export default async function AdminContentPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/admin/content");
  if (!canAccessAdminConsole(profile)) redirect("/admin");

  const entries = await getAllSiteContent();
  const canEdit = canEditSiteContent(profile);

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Admin CMS · Markdown
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Site Content Editor
          </h1>
          <p className="text-sm text-slate-200">
            Update Home, Student Services, Requirements, and Corporate copy with zero code changes.
          </p>
        </div>
      </section>

      <AdminSubnav activePath="/admin/content" />

      <HairlineSection
        eyebrow="Markdown Sections"
        eyebrowTone="blue"
        title="Edit & Preview Live Copy"
      >
        <ContentCmsEditor entries={entries} canEdit={canEdit} />
      </HairlineSection>
    </div>
  );
}
