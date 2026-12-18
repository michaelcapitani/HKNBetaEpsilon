import { LedgerSkeleton } from "@/components/ui/section-skeleton";

export default function RequirementsLoading() {
  return (
    <div>
      <section
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto w-full px-4 py-8 sm:px-6 sm:py-10 lg:px-10 xl:px-14 space-y-2">
          <div
            className="h-3 w-48 animate-pulse"
            style={{ backgroundColor: "var(--border-rule)" }}
          />
          <div
            className="h-9 w-80 max-w-full animate-pulse"
            style={{ backgroundColor: "var(--border-rule)" }}
          />
          <div
            className="h-4 w-96 max-w-full animate-pulse"
            style={{ backgroundColor: "var(--bg-canvas)" }}
          />
        </div>
      </section>
      <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14">
        <LedgerSkeleton rows={5} label="Loading membership requirements" />
      </div>
    </div>
  );
}
