"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, LayoutGrid } from "lucide-react";

interface AdminNavItem {
  href: string;
  label: string;
  description: string;
}

interface AdminNavGroup {
  id: string;
  label: string;
  items: AdminNavItem[];
}

const ADMIN_GROUPS: AdminNavGroup[] = [
  {
    id: "operations",
    label: "Operations",
    items: [
      {
        href: "/admin/members",
        label: "Members & Roles",
        description: "Roster, permissions, electee queue & CSV import",
      },
      {
        href: "/admin/events",
        label: "Events & Shifts",
        description: "Multi-shift events, QR check-in & credit overrides",
      },
      {
        href: "/admin/progress",
        label: "Progress Matrix",
        description: "Standings, checklists, ad-hoc credits & CSV export",
      },
    ],
  },
  {
    id: "programs",
    label: "Programs",
    items: [
      {
        href: "/admin/semesters",
        label: "Semesters",
        description: "Active term & electee/active requirement rules",
      },
      {
        href: "/admin/resumes",
        label: "Resume Book",
        description: "Opt-in résumés, ZIP packets & recruiter links",
      },
      {
        href: "/admin/elections",
        label: "Voting & Elections",
        description: "Chapter polls, bylaws votes, nominations & ballots",
      },
      {
        href: "/admin/nationals",
        label: "Nationals Hub",
        description: "Activity reports, Annual rollup, Induction & vTools",
      },
    ],
  },
  {
    id: "publishing",
    label: "Publishing",
    items: [
      {
        href: "/admin/announcements",
        label: "Announcements",
        description: "Targeted HTML email broadcasts via BCC",
      },
      {
        href: "/admin/content",
        label: "Content CMS",
        description: "Public site Markdown pages & impact metrics",
      },
      {
        href: "/admin/leadership",
        label: "Leadership",
        description: "Executive Board, committee chairs & advisors",
      },
      {
        href: "/admin/sponsors",
        label: "Sponsors",
        description: "Corporate sponsor tiers, logos & wall",
      },
      {
        href: "/admin/db-cafe",
        label: "dB Cafe & POS",
        description: "Cafe hours, menu, POS register, stock & revenue",
      },
      {
        href: "/admin/photocomp",
        label: "Photocomp",
        description: "Photo rounds, moderation, winners & ZIP export",
      },
    ],
  },
];

function findActiveMeta(activePath: string): {
  groupLabel: string | null;
  itemLabel: string;
} {
  if (activePath === "/admin") {
    return { groupLabel: null, itemLabel: "Overview" };
  }
  for (const group of ADMIN_GROUPS) {
    const match = group.items.find((item) => item.href === activePath);
    if (match) {
      return { groupLabel: group.label, itemLabel: match.label };
    }
  }
  return { groupLabel: null, itemLabel: "Overview" };
}

export function AdminSubnav({ activePath }: { activePath: string }) {
  const [openGroup, setOpenGroup] = React.useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const navRef = React.useRef<HTMLDivElement | null>(null);

  const activeMeta = React.useMemo(
    () => findActiveMeta(activePath),
    [activePath]
  );

  React.useEffect(() => {
    setOpenGroup(null);
    setMobileOpen(false);
  }, [activePath]);

  React.useEffect(() => {
    if (!openGroup && !mobileOpen) return;

    const onPointerDown = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenGroup(null);
        setMobileOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenGroup(null);
        setMobileOpen(false);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openGroup, mobileOpen]);

  const isOverview = activePath === "/admin";

  return (
    <div
      ref={navRef}
      className="relative z-20 border-b"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-rule)",
      }}
    >
      {/* Desktop Single-Row Grouped Navigation */}
      <div className="mx-auto hidden w-full max-w-[1680px] items-center justify-between gap-4 px-4 sm:px-6 md:flex lg:px-10">
        <nav
          aria-label="Admin console navigation"
          className="flex h-[50px] items-center gap-6 font-ui text-xs font-bold uppercase tracking-wider"
        >
          <Link
            href="/admin"
            aria-current={isOverview ? "page" : undefined}
            className="inline-flex h-full items-center gap-1.5 border-b-2 transition-colors hover:opacity-80"
            style={{
              borderColor: isOverview ? "var(--brand-gold)" : "transparent",
              color: isOverview ? "var(--text-primary)" : "var(--text-muted)",
            }}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden={true} />
            <span>Overview</span>
          </Link>

          {ADMIN_GROUPS.map((group) => {
            const isGroupActive = group.items.some(
              (item) => item.href === activePath
            );
            const isOpen = openGroup === group.id;

            return (
              <div key={group.id} className="relative h-full">
                <button
                  type="button"
                  onClick={() =>
                    setOpenGroup((prev) => (prev === group.id ? null : group.id))
                  }
                  aria-expanded={isOpen}
                  aria-haspopup="menu"
                  className="inline-flex h-full items-center gap-1 border-b-2 uppercase tracking-wider transition-colors hover:opacity-80"
                  style={{
                    borderColor:
                      isGroupActive || isOpen
                        ? "var(--brand-gold)"
                        : "transparent",
                    color:
                      isGroupActive || isOpen
                        ? "var(--text-primary)"
                        : "var(--text-muted)",
                  }}
                >
                  <span>{group.label}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                    aria-hidden={true}
                  />
                </button>

                {isOpen && (
                  <div
                    role="menu"
                    className="absolute left-0 top-full z-30 mt-px w-72 border shadow-lg"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-rule)",
                      borderTop: "2px solid #FFC72C",
                    }}
                  >
                    <div
                      className="divide-y"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      {group.items.map((item) => {
                        const isActive = activePath === item.href;
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            role="menuitem"
                            aria-current={isActive ? "page" : undefined}
                            onClick={() => setOpenGroup(null)}
                            className="block px-4 py-3 normal-case tracking-normal transition-colors hover:bg-[var(--bg-surface)]"
                            style={{
                              borderColor: "var(--border-rule)",
                              backgroundColor: isActive
                                ? "var(--bg-surface)"
                                : undefined,
                              borderLeft: isActive
                                ? "3px solid var(--brand-gold)"
                                : "3px solid transparent",
                            }}
                          >
                            <div
                              className="font-ui text-xs font-bold uppercase tracking-wider"
                              style={{ color: "var(--text-primary)" }}
                            >
                              {item.label}
                            </div>
                            <div
                              className="mt-0.5 text-xs font-normal"
                              style={{ color: "var(--text-muted)" }}
                            >
                              {item.description}
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Active Section Breadcrumb */}
        <div
          className="hidden lg:flex items-center gap-1.5 font-tech text-[11px] uppercase tracking-wider"
          style={{ color: "var(--text-muted)" }}
          aria-label="Current admin module"
        >
          {activeMeta.groupLabel && (
            <>
              <span>{activeMeta.groupLabel}</span>
              <span aria-hidden="true">/</span>
            </>
          )}
          <span
            className="font-bold"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            {activeMeta.itemLabel}
          </span>
        </div>
      </div>

      {/* Mobile Compact Module Switcher (Zero Wrapping, Zero Horizontal Scroll) */}
      <div className="md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="admin-mobile-module-menu"
          className="flex min-h-[48px] w-full items-center justify-between px-4 font-ui text-xs font-bold uppercase tracking-wider sm:px-6"
          style={{ color: "var(--text-primary)" }}
        >
          <span className="flex items-center gap-2 truncate">
            <LayoutGrid
              className="h-3.5 w-3.5 shrink-0"
              style={{ color: "var(--brand-ieee-blue)" }}
              aria-hidden={true}
            />
            <span className="truncate">
              {activeMeta.groupLabel
                ? `${activeMeta.groupLabel} · ${activeMeta.itemLabel}`
                : `Admin · ${activeMeta.itemLabel}`}
            </span>
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 transition-transform ${
              mobileOpen ? "rotate-180" : ""
            }`}
            aria-hidden={true}
          />
        </button>

        {mobileOpen && (
          <nav
            id="admin-mobile-module-menu"
            aria-label="Admin console sections"
            className="border-t divide-y"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
            }}
          >
            <Link
              href="/admin"
              aria-current={isOverview ? "page" : undefined}
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[46px] items-center justify-between px-4 font-ui text-xs font-bold uppercase tracking-wider sm:px-6"
              style={{
                borderColor: "var(--border-rule)",
                borderLeft: isOverview
                  ? "3px solid var(--brand-gold)"
                  : "3px solid transparent",
              }}
            >
              <span>Overview</span>
              <span style={{ color: "var(--brand-ieee-blue)" }} aria-hidden="true">
                →
              </span>
            </Link>

            {ADMIN_GROUPS.map((group) => (
              <div
                key={group.id}
                style={{ borderColor: "var(--border-rule)" }}
              >
                <div
                  className="px-4 py-2 font-tech text-[11px] font-bold uppercase tracking-widest sm:px-6"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-muted)",
                  }}
                >
                  {group.label}
                </div>
                <div
                  className="divide-y"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  {group.items.map((item) => {
                    const isActive = activePath === item.href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={isActive ? "page" : undefined}
                        onClick={() => setMobileOpen(false)}
                        className="flex min-h-[46px] items-center justify-between px-4 font-ui text-xs font-semibold uppercase tracking-wider sm:px-6"
                        style={{
                          borderColor: "var(--border-rule)",
                          borderLeft: isActive
                            ? "3px solid var(--brand-gold)"
                            : "3px solid transparent",
                          color: isActive
                            ? "var(--text-primary)"
                            : "var(--text-secondary)",
                        }}
                      >
                        <span>{item.label}</span>
                        <span
                          style={{ color: "var(--brand-ieee-blue)" }}
                          aria-hidden="true"
                        >
                          →
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
