export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-label="Loading officer console">
      <div
        className="border-b px-4 py-6 sm:px-6 lg:px-10"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="space-y-2">
          <div className="h-3 w-40 animate-pulse bg-[var(--border-rule)]" />
          <div className="h-8 w-56 animate-pulse bg-[var(--border-rule)]" />
        </div>
      </div>
      <div className="space-y-8 px-4 py-8 sm:px-6 lg:px-10">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse border"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            />
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse border"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
