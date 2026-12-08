import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { canAccessAdminConsole, canManageNationals } from "@/lib/auth/policy";
import { getNationalsHubData } from "@/lib/nationals/queries";
import { HairlineSection } from "@/components/ui/hairline-section";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { NationalsHubClient } from "@/components/admin/nationals-hub-client";

export const dynamic = "force-dynamic";

export default async function AdminNationalsPage({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/admin/nationals");
  if (!canAccessAdminConsole(profile)) redirect("/admin");
  if (!canManageNationals(profile)) redirect("/admin");

  const params = await searchParams;
  const data = await getNationalsHubData(params.semester);

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Admin Console · IEEE-HKN Nationals
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Nationals Chapter Operations Hub
          </h1>
          <p className="text-sm text-slate-200 max-w-3xl">
            Auto-compile IEEE-HKN Chapter Activity Reports, Annual Chapter
            Report rollups, Induction Portal rosters, and IEEE vTools officer
            lists straight from your Beta Epsilon portal data.
          </p>
        </div>
      </section>

      <AdminSubnav activePath="/admin/nationals" />

      <HairlineSection
        eyebrow="IEEE-HKN Beta Epsilon"
        eyebrowTone="gold"
        title="Reporting & Compliance Workspace"
      >
        <NationalsHubClient data={data} />
      </HairlineSection>
    </div>
  );
}
