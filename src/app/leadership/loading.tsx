export default function LeadershipLoading() {
  return (
    <div aria-busy="true" aria-label="Loading chapter leadership">
      <div
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14 space-y-3">
          <div className="h-3 w-32 animate-pulse bg-[var(--border-rule)]" />
          <div className="h-9 w-64 animate-pulse bg-[var(--border-rule)]" />
        </div>
      </div>
      <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="border-t pt-5 space-y-3"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <div className="h-5 w-40 animate-pulse bg-[var(--border-rule)]" />
            <div className="h-4 w-full animate-pulse bg-[var(--bg-surface)]" />
          </div>
        ))}
      </div>
    </div>
  );
}
