import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { canAccessAdminConsole, canEditSiteContent } from "@/lib/auth/policy";
import { getSiteContentMap, getSponsors } from "@/lib/cms/queries";
import { HairlineSection } from "@/components/ui/hairline-section";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { SponsorsManager } from "@/components/admin/sponsors-manager";
import { CorporatePacketManager } from "@/components/admin/corporate-packet-manager";

export const dynamic = "force-dynamic";

export default async function AdminSponsorsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/admin/sponsors");
  if (!canAccessAdminConsole(profile)) redirect("/admin");

  const [sponsors, content] = await Promise.all([
    getSponsors(true),
    getSiteContentMap(["companies_sponsorship_packet"]),
  ]);
  const packetUrl =
    content.companies_sponsorship_packet?.body_md?.trim() || null;
  const canEdit = canEditSiteContent(profile);

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Admin CMS · Corporate Relations
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Tiered Sponsor Wall
          </h1>
          <p className="text-sm text-slate-200">
            Manage Platinum, Gold, Silver, and Bronze sponsors displayed on Home and For Companies.
          </p>
        </div>
      </section>

      <AdminSubnav activePath="/admin/sponsors" />

      <HairlineSection
        eyebrow="Sponsorship Packet"
        eyebrowTone="blue"
        title="Corporate Sponsorship Packet"
      >
        <CorporatePacketManager currentUrl={packetUrl} canEdit={canEdit} />
      </HairlineSection>

      <HairlineSection
        eyebrow="Sponsor Wall"
        eyebrowTone="gold"
        title="Manage Corporate Partners"
      >
        <SponsorsManager sponsors={sponsors} canEdit={canEdit} />
      </HairlineSection>
    </div>
  );
}
