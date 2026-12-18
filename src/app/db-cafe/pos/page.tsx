import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { getCurrentProfile } from "@/lib/supabase/server";
import {
  getDbCafeMenuItems,
  getDbCafePosAccess,
  getDbCafeTransactions,
} from "@/lib/cms/db-cafe";
import { HairlineSection } from "@/components/ui/hairline-section";
import { DbCafePosClient } from "@/components/db-cafe/db-cafe-pos-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "dB Cafe POS & Inventory",
  description:
    "Point-of-sale register, inventory tracking, and Cash/Venmo revenue analytics for IEEE-HKN Beta Epsilon dB Cafe operators.",
  robots: { index: false, follow: false },
};

export default async function DbCafePosPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/db-cafe/pos");

  const access = await getDbCafePosAccess(profile);

  if (!access.canUseRegister) {
    return (
      <div>
        <section className="bg-[#002855] text-white">
          <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
            <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
              The dB Cafe · Point of Sale
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
              Register Access Restricted
            </h1>
          </div>
        </section>

        <HairlineSection
          eyebrow="Profile-Based Access Control"
          eyebrowTone="gold"
          title="dB Cafe Shift Signup Required"
        >
          <div
            className="max-w-2xl border p-6 space-y-4"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
              borderTop: "3px solid var(--brand-scarlet)",
            }}
          >
            <div className="flex items-center gap-2 font-ui text-sm font-bold">
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>
                You are not currently scheduled for a dB Cafe shift.
              </span>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              To protect chapter inventory and revenue logs, the dB Cafe
              Register is automatically unlocked for IEEE-HKN electees and active
              members who are signed up for an active or upcoming{" "}
              <strong>dB Cafe shift</strong>, as well as chapter Officers,
              Admins, and designated dB Cafe Managers.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/events?type=db_cafe"
                className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white"
                style={{ borderBottom: "3px solid #FFC72C" }}
              >
                Sign Up for a dB Cafe Shift →
              </Link>
              <Link
                href="/db-cafe"
                className="inline-flex min-h-[44px] items-center border px-4 font-ui text-xs font-bold uppercase tracking-wider"
                style={{ borderColor: "var(--border-rule)" }}
              >
                Back to dB Cafe Menu
              </Link>
            </div>
          </div>
        </HairlineSection>
      </div>
    );
  }

  const [items, transactions] = await Promise.all([
    getDbCafeMenuItems(access.canManage),
    getDbCafeTransactions(2000),
  ]);

  const accessLabel = access.canManage
    ? "Manager (Full Access)"
    : access.activeShiftSummary || "Shift Operator (Register)";

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
              The dB Cafe · Point of Sale &amp; Inventory
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
              dB Cafe Register
            </h1>
            <p className="text-sm text-slate-200">
              Record Cash &amp; Venmo (@HKN-BE) sales, track stock levels, and
              review chapter revenue logs.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/db-cafe"
              className="inline-flex min-h-[44px] items-center border border-white/40 px-4 font-ui text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10"
            >
              Public Menu
            </Link>
            {access.canManage && (
              <Link
                href="/admin/db-cafe"
                className="inline-flex min-h-[44px] items-center border border-[#FFC72C] px-4 font-ui text-xs font-bold uppercase tracking-wider text-[#FFC72C] hover:bg-white/10"
              >
                Edit Hours &amp; CMS →
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1680px] px-4 py-8 sm:px-6 lg:px-10">
        <DbCafePosClient
          items={items}
          transactions={transactions}
          canManage={access.canManage}
          operatorName={profile.full_name || profile.uniqname || profile.email}
          accessLabel={accessLabel}
        />
      </div>
    </div>
  );
}
