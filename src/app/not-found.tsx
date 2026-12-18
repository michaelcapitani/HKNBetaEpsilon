import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
      <div
        className="border p-8 space-y-5"
        style={{
          borderColor: "var(--border-rule)",
          borderTop: "3px solid #002855",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div
          className="font-tech text-xs font-bold uppercase tracking-widest"
          style={{ color: "var(--brand-ieee-blue)" }}
        >
          404 · Page Not Found
        </div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
          This page doesn&apos;t exist
        </h1>
        <p
          className="text-sm leading-relaxed"
          style={{ color: "var(--text-secondary)" }}
        >
          The link may have moved, expired, or require an IEEE-HKN Beta Epsilon
          member sign-in. Use the links below to get back on track.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white hover:opacity-90"
            style={{ borderBottom: "3px solid #FFC72C" }}
          >
            Home Page
          </Link>
          <Link
            href="/events"
            className="inline-flex min-h-[44px] items-center border px-5 font-ui text-xs font-bold uppercase tracking-wider hover:opacity-80"
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--text-primary)",
            }}
          >
            Events &amp; Shifts
          </Link>
          <Link
            href="/tutoring"
            className="inline-flex min-h-[44px] items-center border px-5 font-ui text-xs font-bold uppercase tracking-wider hover:opacity-80"
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--text-primary)",
            }}
          >
            Advising &amp; Peer Tutoring
          </Link>
        </div>
      </div>
    </div>
  );
}
