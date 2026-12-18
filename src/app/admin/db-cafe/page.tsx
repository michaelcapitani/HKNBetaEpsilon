import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import {
  canAccessAdminConsole,
  canEditSiteContent,
  canManageDbCafe,
} from "@/lib/auth/policy";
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
  const canEdit = canEditSiteContent(profile) || canManageDbCafe(profile);

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
              Admin CMS · The dB Cafe
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
              Hours, Menu &amp; POS
            </h1>
            <p className="text-sm text-slate-200">
              Update dB Cafe operating hours and menu descriptions, or launch
              the POS register for sales, inventory, and Cash/Venmo analytics.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/admin/finance"
              className="inline-flex min-h-[44px] items-center border border-white/30 bg-white/10 px-4 font-tech text-xs font-semibold uppercase tracking-wider text-white hover:bg-white/20"
            >
              Synced to Treasury &amp; Finance →
            </Link>
            <Link
              href="/db-cafe/pos"
              className="inline-flex min-h-[44px] items-center bg-[#FFC72C] px-5 font-ui text-xs font-bold uppercase tracking-wider text-[#002855] hover:opacity-90"
            >
              Launch POS Register &amp; Stock →
            </Link>
          </div>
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
