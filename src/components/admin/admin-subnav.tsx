import Link from "next/link";

const ADMIN_TABS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/members", label: "Members & Roles" },
  { href: "/admin/events", label: "Events & Shifts" },
  { href: "/admin/progress", label: "Progress Matrix" },
  { href: "/admin/semesters", label: "Semesters" },
  { href: "/admin/resumes", label: "Resume Book" },
  { href: "/admin/elections", label: "Elections" },
  { href: "/admin/announcements", label: "Announcements" },
  { href: "/admin/content", label: "Content CMS" },
  { href: "/admin/leadership", label: "Leadership" },
  { href: "/admin/sponsors", label: "Sponsors" },
];

export function AdminSubnav({ activePath }: { activePath: string }) {
  return (
    <div
      className="border-b"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-rule)",
      }}
    >
      <nav
        aria-label="Admin console navigation"
        className="mx-auto flex max-w-6xl flex-nowrap overflow-x-auto gap-4 whitespace-nowrap px-4 sm:flex-wrap sm:gap-6 sm:px-6 lg:px-8"
      >
        {ADMIN_TABS.map((tab) => {
          const isActive = activePath === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={isActive ? "page" : undefined}
              className="inline-flex min-h-[48px] shrink-0 items-center border-b-2 px-1 font-ui text-xs font-bold uppercase tracking-wider transition-colors hover:opacity-80 sm:px-0"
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
