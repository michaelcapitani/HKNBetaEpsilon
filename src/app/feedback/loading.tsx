import { ProfilePanelSkeleton } from "@/components/ui/section-skeleton";

export default function FeedbackLoading() {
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
            className="h-3 w-36 animate-pulse"
            style={{ backgroundColor: "var(--border-rule)" }}
          />
          <div
            className="h-9 w-64 max-w-full animate-pulse"
            style={{ backgroundColor: "var(--border-rule)" }}
          />
          <div
            className="h-4 w-96 max-w-full animate-pulse"
            style={{ backgroundColor: "var(--bg-canvas)" }}
          />
        </div>
      </section>
      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 lg:px-10">
        <ProfilePanelSkeleton label="Loading feedback form" />
      </div>
    </div>
  );
}
