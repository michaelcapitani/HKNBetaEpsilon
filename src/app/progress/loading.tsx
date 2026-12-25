export default function ProgressLoading() {
  return (
    <div aria-busy="true" aria-label="Loading semester progress">
      <div className="bg-[#002855]">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-3">
          <div className="h-3 w-36 animate-pulse bg-white/20" />
          <div className="h-9 w-72 animate-pulse bg-white/25" />
          <div className="h-4 w-56 animate-pulse bg-white/15" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-5">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="border-b py-5 space-y-3"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <div className="flex justify-between">
              <div className="h-5 w-48 animate-pulse bg-[var(--border-rule)]" />
              <div className="h-5 w-20 animate-pulse bg-[var(--border-rule)]" />
            </div>
            <div className="h-3 w-full animate-pulse bg-[var(--bg-surface)]" />
          </div>
        ))}
      </div>
    </div>
  );
}
