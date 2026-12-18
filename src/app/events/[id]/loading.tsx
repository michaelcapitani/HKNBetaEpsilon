import { LedgerSkeleton } from "@/components/ui/section-skeleton";

export default function EventDetailLoading() {
  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-3">
          <div className="h-3.5 w-32 animate-pulse bg-white/20" />
          <div className="flex gap-2">
            <div className="h-5 w-24 animate-pulse bg-white/20" />
            <div className="h-5 w-20 animate-pulse bg-white/15" />
          </div>
          <div className="h-9 w-2/3 max-w-xl animate-pulse bg-white/25" />
          <div className="h-4 w-56 animate-pulse bg-white/15" />
        </div>
      </section>
      <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10">
        <LedgerSkeleton rows={4} label="Loading event details and shifts" />
      </div>
    </div>
  );
}
