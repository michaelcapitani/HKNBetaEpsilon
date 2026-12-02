import { redirect } from "next/navigation";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canEditSiteContent, canManageProgress } from "@/lib/auth/policy";
import { loadSemesters } from "@/lib/progress/queries";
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

  const semesters = await loadSemesters();
  const supabase = await createServerSupabaseClient();
  let categories: RequirementCategoryRow[] = [];

  if (supabase) {
    const { data } = await supabase
      .from("requirement_categories")
      .select("*")
      .order("sort_order", { ascending: true });
    categories = (data ?? []) as RequirementCategoryRow[];
  }

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Admin Console · Semesters & Requirement Engine
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Semesters & Requirement Rules
          </h1>
          <p className="max-w-2xl text-sm text-slate-200">
            Configure academic semesters, set the active term, and define
            hour-based, event-count, point-based, or manual checklist rules for
            Electees and Active Members.
          </p>
        </div>
      </section>

      <AdminSubnav activePath="/admin/semesters" />

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <SemestersConsole semesters={semesters} categories={categories} />
      </div>
    </div>
  );
}
