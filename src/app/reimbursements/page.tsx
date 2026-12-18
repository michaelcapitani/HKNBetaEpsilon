import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { canAccessAdminConsole, isHknMember } from "@/lib/auth/policy";
import { getMemberReimbursementsData } from "@/lib/finance/queries";
import { ReimbursementPortalClient } from "@/components/finance/reimbursement-portal-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reimbursements & Event Closeout",
  description:
    "Submit IEEE-HKN Beta Epsilon expense reimbursement requests and confirm past event financials.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function ReimbursementsPage({
  searchParams,
}: {
  searchParams?: Promise<{ event?: string | string[] }>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login?next=/reimbursements");
  }

  if (!isHknMember(profile)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center space-y-4">
        <div
          className="font-tech text-xs font-bold uppercase tracking-wider"
          style={{ color: "var(--brand-ieee-blue)" }}
        >
          IEEE-HKN Member Portal
        </div>
        <h1 className="font-editorial text-3xl font-normal">
          IEEE-HKN Membership Required
        </h1>
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
          Reimbursement requests are available to IEEE-HKN electees, active
          members, officers, and alumni. If you believe your membership tier
          needs updating, please contact an officer.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white"
            style={{ borderBottom: "3px solid #FFC72C" }}
          >
            Return Home →
          </Link>
        </div>
      </div>
    );
  }

  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const rawEvent = resolvedSearchParams?.event;
  const initialEventId = Array.isArray(rawEvent)
    ? rawEvent[0]?.trim() || undefined
    : rawEvent?.trim() || undefined;

  const data = await getMemberReimbursementsData(profile.id);
  const isOfficer = Boolean(
    profile.is_officer || profile.is_admin || profile.is_advisor
  );

  return (
    <div>
      <section
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto flex w-full flex-wrap items-end justify-between gap-4 px-4 py-8 sm:px-6 sm:py-10 lg:px-10 xl:px-14">
          <div className="space-y-2">
            <div
              className="font-tech text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Member Portal · {data.activeSemester?.name ?? "Chapter Treasury"}
            </div>
            <h1 className="font-editorial text-3xl font-normal sm:text-4xl">
              Reimbursements &amp; Expense Claims
            </h1>
            <p
              className="max-w-2xl text-sm leading-relaxed sm:text-base"
              style={{ color: "var(--text-secondary)" }}
            >
              Submit chapter expense receipts for Treasurer approval and track
              payout status.
            </p>
          </div>

          {canAccessAdminConsole(profile) && (
            <Link
              href="/admin/finance"
              className="inline-flex min-h-[44px] items-center border px-4 font-tech text-xs font-bold uppercase tracking-wider hover:bg-[var(--bg-canvas)]"
              style={{
                borderColor: "var(--brand-ieee-blue)",
                color: "var(--brand-ieee-blue)",
              }}
            >
              Open Treasury Console →
            </Link>
          )}
        </div>
      </section>

      <div className="mx-auto w-full px-4 py-8 sm:px-6 lg:px-10 xl:px-14">
        <ReimbursementPortalClient
          activeSemester={data.activeSemester}
          reimbursements={data.reimbursements}
          events={data.events}
          isOfficer={isOfficer}
          initialEventId={initialEventId}
        />
      </div>
    </div>
  );
}
