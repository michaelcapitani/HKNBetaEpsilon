import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { canAccessAdminConsole, canEditSiteContent } from "@/lib/auth/policy";
import { getDbCafeHours, getDbCafeMenuItems } from "@/lib/cms/db-cafe";
import { HairlineSection } from "@/components/ui/hairline-section";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { DbCafeManager } from "@/components/admin/db-cafe-manager";

export const dynamic = "force-dynamic";

export default async function AdminDbCafePage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/admin/db-cafe");
  if (!canAccessAdminConsole(profile)) redirect("/admin");

  const [hours, menuItems] = await Promise.all([
    getDbCafeHours(true),
    getDbCafeMenuItems(true),
  ]);
  const canEdit = canEditSiteContent(profile);

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Admin CMS · The dB Cafe
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Hours &amp; Menu Pricing
          </h1>
          <p className="text-sm text-slate-200">
            Update dB Cafe operating hours, menu items, prices, and stock status
            for the public /db-cafe page.
          </p>
        </div>
      </section>

      <AdminSubnav activePath="/admin/db-cafe" />

      <HairlineSection
        eyebrow="North Campus Lounge"
        eyebrowTone="gold"
        title="Manage Hours & Menu"
      >
        <DbCafeManager hours={hours} menuItems={menuItems} canEdit={canEdit} />
      </HairlineSection>
    </div>
  );
}
