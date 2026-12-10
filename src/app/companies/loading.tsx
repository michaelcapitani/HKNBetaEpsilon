export default function CompaniesLoading() {
  return (
    <div aria-busy="true" aria-label="Loading corporate partnerships">
      <div
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14 space-y-3">
          <div className="h-3 w-36 animate-pulse bg-[var(--border-rule)]" />
          <div className="h-9 w-72 animate-pulse bg-[var(--border-rule)]" />
          <div className="h-12 w-full max-w-xl animate-pulse bg-[var(--bg-canvas)]" />
        </div>
      </div>
      <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14">
        <div className="grid gap-6 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-40 animate-pulse border"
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
