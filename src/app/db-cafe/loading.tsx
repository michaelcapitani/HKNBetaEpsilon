export default function DbCafeLoading() {
  return (
    <div aria-busy="true" aria-label="Loading The dB Cafe">
      <div className="bg-[#002855] py-10">
        <div className="mx-auto grid w-full gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-10 xl:px-14">
          <div className="space-y-4 lg:col-span-7">
            <div className="h-3 w-48 animate-pulse bg-white/20" />
            <div className="h-10 w-56 animate-pulse bg-white/20" />
            <div className="h-14 w-full max-w-lg animate-pulse bg-white/10" />
          </div>
          <div className="lg:col-span-5">
            <div className="aspect-[16/10] w-full animate-pulse border border-white/20 bg-[#001B3A]" />
          </div>
        </div>
      </div>
      <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14 space-y-6">
        <div className="h-7 w-44 animate-pulse bg-[var(--border-rule)]" />
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1].map((i) => (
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
