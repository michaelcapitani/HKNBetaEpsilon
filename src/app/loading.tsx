export default function Loading() {
  return (
    <div
      className="mx-auto w-full max-w-[1680px] px-4 py-12 sm:px-6 lg:px-10 space-y-6 animate-pulse"
      aria-busy="true"
      aria-label="Loading page content"
    >
      <div
        className="h-4 w-40 rounded-none"
        style={{ backgroundColor: "var(--border-rule)" }}
      />
      <div
        className="h-10 w-2/3 max-w-md rounded-none"
        style={{ backgroundColor: "var(--border-rule)" }}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 pt-4">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="h-40 border"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
            }}
          />
        ))}
      </div>
    </div>
  );
}
