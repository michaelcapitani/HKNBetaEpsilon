export default function EventsLoading() {
  return (
    <div aria-busy="true" aria-label="Loading events">
      <div
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto w-full px-4 py-8 sm:px-6 sm:py-10 lg:px-10 xl:px-14 space-y-3">
          <div className="h-3 w-28 animate-pulse bg-[var(--border-rule)]" />
          <div className="h-9 w-64 animate-pulse bg-[var(--border-rule)]" />
          <div className="h-4 w-96 max-w-full animate-pulse bg-[var(--border-rule)]" />
        </div>
      </div>
      <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14 space-y-6">
        <div className="h-11 w-full animate-pulse border-b border-[var(--border-rule)] bg-[var(--bg-surface)]" />
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="border-b py-6 space-y-3"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <div className="h-5 w-1/3 animate-pulse bg-[var(--border-rule)]" />
            <div className="h-4 w-2/3 animate-pulse bg-[var(--bg-surface)]" />
            <div className="h-14 w-full animate-pulse bg-[var(--bg-surface)]" />
          </div>
        ))}
      </div>
    </div>
  );
}
