export default function ElectionsLoading() {
  return (
    <div aria-busy="true" aria-label="Loading elections and polls">
      <div className="bg-[#002855] py-10">
        <div className="mx-auto w-full px-4 sm:px-6 lg:px-10 xl:px-14 space-y-3">
          <div className="h-3 w-40 animate-pulse bg-white/20" />
          <div className="h-9 w-64 animate-pulse bg-white/20" />
        </div>
      </div>
      <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14 space-y-4">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-32 animate-pulse border"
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
