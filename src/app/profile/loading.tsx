export default function ProfileLoading() {
  return (
    <div aria-busy="true" aria-label="Loading profile">
      <div className="bg-[#002855] py-10">
        <div className="mx-auto w-full px-4 sm:px-6 lg:px-10 xl:px-14 space-y-3">
          <div className="h-3 w-48 animate-pulse bg-white/20" />
          <div className="h-9 w-64 animate-pulse bg-white/20" />
          <div className="h-6 w-40 animate-pulse bg-white/10" />
        </div>
      </div>
      <div className="mx-auto w-full px-4 py-8 sm:px-6 lg:px-10 xl:px-14 space-y-6">
        <div className="h-12 w-full animate-pulse border-b border-[var(--border-rule)] bg-[var(--bg-surface)]" />
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-16 animate-pulse border"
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
