export default function AwardsLoading() {
  return (
    <div aria-busy="true" aria-label="Loading awards and traditions">
      <div className="bg-[#002855] py-12">
        <div className="mx-auto w-full px-4 sm:px-6 lg:px-10 xl:px-14 space-y-3">
          <div className="h-3 w-44 animate-pulse bg-white/20" />
          <div className="h-9 w-72 animate-pulse bg-white/20" />
          <div className="h-12 w-full max-w-2xl animate-pulse bg-white/10" />
        </div>
      </div>
      <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14 space-y-6">
        <div
          className="h-48 w-full animate-pulse border"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        />
        <div className="grid gap-8 lg:grid-cols-2">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse border-t-2"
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
