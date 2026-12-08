import Link from "next/link";

const TABS = [
  { href: "/requirements", label: "Overview" },
  { href: "/requirements/invitation", label: "Invitation" },
  { href: "/requirements/electing", label: "Electing" },
  { href: "/requirements/active-member", label: "Active Member" },
];

export function RequirementsSubnav({ activePath }: { activePath: string }) {
  return (
    <div
      className="border-b"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-rule)",
      }}
    >
      <nav
        aria-label="Requirements sections"
        className="mx-auto flex w-full max-w-[1680px] flex-wrap gap-2 px-4 sm:gap-6 sm:px-6 lg:px-10"
      >
        {TABS.map((tab) => {
          const isActive = activePath === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={isActive ? "page" : undefined}
              className="inline-flex min-h-[48px] items-center border-b-2 px-2 font-ui text-xs font-bold uppercase tracking-wider transition-colors hover:opacity-80 sm:px-0"
              style={{
                borderColor: isActive ? "var(--brand-gold)" : "transparent",
                color: isActive ? "var(--text-primary)" : "var(--text-muted)",
              }}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
