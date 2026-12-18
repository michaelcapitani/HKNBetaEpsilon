import Link from "next/link";
import { redirect } from "next/navigation";
import { Receipt } from "lucide-react";
import { getCurrentProfile } from "@/lib/supabase/server";
import { getFinanceDashboardData } from "@/lib/finance/queries";
import { HairlineSection } from "@/components/ui/hairline-section";
import { FinanceDashboardClient } from "@/components/admin/finance-dashboard-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Treasury & Finance · Officer Console",
};

export default async function AdminFinancePage({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/admin/finance");
  if (!profile.is_admin && !profile.is_officer) redirect("/admin");

  const { semester } = await searchParams;
  const data = await getFinanceDashboardData(semester || null);

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto flex w-full max-w-[1680px] flex-wrap items-end justify-between gap-4 px-4 py-10 sm:px-6 lg:px-10">
          <div className="space-y-2">
            <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
              Officer Console · Treasury &amp; Finance
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
              Treasurer Command Center
            </h1>
            <p className="max-w-2xl text-sm text-slate-200">
              Review member reimbursement requests, manage semester budgets and
              ledger entries, confirm event actuals, and track auto-synced dB
              Cafe POS revenue.
            </p>
          </div>
          <Link
            href="/reimbursements"
            className="inline-flex min-h-[44px] items-center gap-2 border border-[#FFC72C] bg-[#FFC72C]/10 px-4 font-ui text-xs font-bold uppercase tracking-wider text-[#FFC72C] transition-colors hover:bg-[#FFC72C]/20"
          >
            <Receipt className="h-4 w-4" aria-hidden={true} />
            <span>Submit a Reimbursement →</span>
          </Link>
        </div>
      </section>

      <HairlineSection
        eyebrow="Chapter Financials"
        eyebrowTone="gold"
        title={
          data.activeSemester
            ? `${data.activeSemester.name} P&L & Reimbursements`
            : "Semester P&L & Reimbursements"
        }
      >
        <FinanceDashboardClient data={data} />
      </HairlineSection>
    </div>
  );
}
