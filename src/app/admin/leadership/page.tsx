import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { canAccessAdminConsole, canEditSiteContent } from "@/lib/auth/policy";
import { getLeadershipEntries } from "@/lib/cms/queries";
import { loadSemesters } from "@/lib/progress/queries";
import { HairlineSection } from "@/components/ui/hairline-section";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { LeadershipManager } from "@/components/admin/leadership-manager";

export const dynamic = "force-dynamic";

export default async function AdminLeadershipPage({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/admin/leadership");
  if (!canAccessAdminConsole(profile)) redirect("/admin");

  const [{ semester: initialSemesterId }, entries, semesters] =
    await Promise.all([
      searchParams,
      getLeadershipEntries(true),
      loadSemesters(),
    ]);
  const canEdit = canEditSiteContent(profile);

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Admin CMS · Leadership
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Officers &amp; Advisors
          </h1>
          <p className="text-sm text-slate-200">
            Link officers to specific semesters, manage ongoing advisors, and
            update role descriptions. Headshots, major, and graduation term sync
            automatically from each member&apos;s personal profile.
          </p>
        </div>
      </section>

      <AdminSubnav activePath="/admin/leadership" />

      <HairlineSection
        eyebrow="Leadership Roster"
        eyebrowTone="gold"
        title="Manage Public Leadership Cards"
      >
        <LeadershipManager
          entries={entries}
          semesters={semesters}
          initialSemesterId={initialSemesterId ?? ""}
          canEdit={canEdit}
        />
      </HairlineSection>
    </div>
  );
}
