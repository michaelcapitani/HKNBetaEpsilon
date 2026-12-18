import { LedgerSkeleton } from "@/components/ui/section-skeleton";

export default function ReimbursementsLoading() {
  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
          <div className="h-3 w-40 animate-pulse bg-white/20" />
          <div className="h-9 w-72 max-w-full animate-pulse bg-white/25" />
          <div className="h-4 w-96 max-w-full animate-pulse bg-white/15" />
        </div>
      </section>
      <div className="mx-auto w-full max-w-[1680px] px-4 py-8 sm:px-6 lg:px-10">
        <LedgerSkeleton rows={5} label="Loading reimbursements" />
      </div>
    </div>
  );
}
