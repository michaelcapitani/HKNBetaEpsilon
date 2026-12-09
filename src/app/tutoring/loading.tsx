export default function TutoringLoading() {
  return (
    <div aria-busy="true" aria-label="Loading tutoring schedule">
      <div
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14 space-y-3">
          <div className="h-3 w-32 animate-pulse bg-[var(--border-rule)]" />
          <div className="h-9 w-72 animate-pulse bg-[var(--border-rule)]" />
        </div>
      </div>
      <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14 space-y-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 w-full animate-pulse border bg-[var(--bg-surface)]"
            style={{ borderColor: "var(--border-rule)" }}
          />
        ))}
      </div>
    </div>
  );
}
