export default function MembersLoading() {
  return (
    <div aria-busy="true" aria-label="Loading member directory">
      <div
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14 space-y-3">
          <div className="h-3 w-32 animate-pulse bg-[var(--border-rule)]" />
          <div className="h-9 w-56 animate-pulse bg-[var(--border-rule)]" />
          <div className="h-4 w-96 max-w-full animate-pulse bg-[var(--bg-canvas)]" />
        </div>
      </div>
      <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-36 animate-pulse border"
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
