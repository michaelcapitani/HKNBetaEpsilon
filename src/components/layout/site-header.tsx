"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  ChevronDown,
  Eye,
  Keyboard,
  LogOut,
  Menu,
  Receipt,
  Search,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { ChapterLockup } from "@/components/ui/chapter-lockup";
import { ThemeToggle } from "./theme-toggle";
import { NotificationBell } from "./notification-bell";
import { useShortcutOverlay } from "./keyboard-shortcuts";
import { useAuthProfile } from "@/components/providers/auth-profile-provider";
import type { UserProfile } from "@/lib/auth/policy";
import { canAccessAdminConsole, isHknMember } from "@/lib/auth/policy";
import { getAllowedViewAsOptions } from "@/lib/auth/view-as";
import { setViewAsRoleAction } from "@/app/admin/view-as-actions";
import { useFocusTrap } from "@/lib/a11y/use-focus-trap";

interface SiteHeaderProps {
  profile?: UserProfile | null;
}

interface NavMenuItem {
  href: string;
  label: string;
  description: string;
}

const SERVICES_LINKS: NavMenuItem[] = [
  {
    href: "/tutoring",
    label: "Advising & Peer Tutoring",
    description: "Free coursework help, school & career advice",
  },
  {
    href: "/db-cafe",
    label: "The dB Cafe",
    description: "Hours, student menu & North Campus lounge",
  },
];

const ABOUT_LINKS: NavMenuItem[] = [
  {
    href: "/leadership",
    label: "Leadership & Bylaws",
    description: "Executive Board, advisors & chapter governance",
  },
  {
    href: "/awards",
    label: "Awards & Traditions",
    description: "Key & Outstanding Chapter, Professor of the Year & Mixer",
  },
  {
    href: "/companies",
    label: "Companies & Sponsors",
    description: "Corporate events, recruiting mixers & partners",
  },
];

type OpenMenu = "services" | "about" | "portal" | "account" | null;

function getRoleSummary(profile: UserProfile): string {
  if (profile.is_admin) return "Admin";
  if (profile.is_advisor) return "Advisor";
  if (profile.is_officer) return profile.officer_title || "Officer";
  if (profile.membership_status === "active_member") return "Active Member";
  if (profile.membership_status === "inactive_member") return "Inactive Member";
  if (profile.membership_status === "electee") return "Electee";
  if (profile.membership_status === "alumni") return "Alumni";
  return "UMich User";
}

export function SiteHeader({ profile: profileProp }: SiteHeaderProps) {
  const router = useRouter();
  const {
    profile: authProfile,
    realIsAdmin,
    realIsOfficer,
    viewAs,
    refreshProfile,
  } = useAuthProfile();
  const profile = profileProp !== undefined ? profileProp : authProfile;
  const pathname = usePathname();
  const { openPalette, openShortcuts } = useShortcutOverlay();

  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [openMenu, setOpenMenu] = React.useState<OpenMenu>(null);
  const [scrolled, setScrolled] = React.useState(false);
  const [viewAsPending, setViewAsPending] = React.useState(false);

  const handleViewAsChange = async (nextRole: string) => {
    setViewAsPending(true);
    try {
      const res = await setViewAsRoleAction(nextRole || null);
      if (res.ok) {
        setOpenMenu(null);
        setMobileOpen(false);
        await refreshProfile();
        router.refresh();
      }
    } finally {
      setViewAsPending(false);
    }
  };

  const headerRef = React.useRef<HTMLElement | null>(null);
  const mobileToggleRef = React.useRef<HTMLButtonElement | null>(null);
  const mobileDrawerRef = React.useRef<HTMLDivElement | null>(null);
  const menuTriggerRefs = React.useRef<
    Partial<Record<Exclude<OpenMenu, null>, HTMLButtonElement | null>>
  >({});

  const showAdmin = canAccessAdminConsole(profile);
  const showProgress = isHknMember(profile);

  const closeMobile = React.useCallback(() => setMobileOpen(false), []);
  useFocusTrap(mobileOpen, mobileDrawerRef, closeMobile, mobileToggleRef);

  React.useEffect(() => {
    setMobileOpen(false);
    setOpenMenu(null);
  }, [pathname]);

  React.useEffect(() => {
    if (!openMenu) return;

    const onPointerDown = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        const trigger = menuTriggerRefs.current[openMenu];
        setOpenMenu(null);
        trigger?.focus();
        return;
      }

      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "Home" ||
        event.key === "End"
      ) {
        const trigger = menuTriggerRefs.current[openMenu];
        const container = trigger?.parentElement;
        const menuEl = container?.querySelector<HTMLElement>('[role="menu"]');
        if (!menuEl) return;

        const items = Array.from(
          menuEl.querySelectorAll<HTMLElement>('[role="menuitem"]')
        ).filter((el) => el.offsetParent !== null);
        if (items.length === 0) return;

        const target = event.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === "INPUT" ||
            target.tagName === "SELECT" ||
            target.tagName === "TEXTAREA")
        ) {
          return;
        }

        event.preventDefault();
        const currentIndex = items.indexOf(
          document.activeElement as HTMLElement
        );

        let nextIndex = 0;
        if (event.key === "Home") {
          nextIndex = 0;
        } else if (event.key === "End") {
          nextIndex = items.length - 1;
        } else if (event.key === "ArrowDown") {
          nextIndex =
            currentIndex === -1 ? 0 : (currentIndex + 1) % items.length;
        } else if (event.key === "ArrowUp") {
          nextIndex =
            currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
        }

        items[nextIndex]?.focus();
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [openMenu]);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isEventsActive = pathname.startsWith("/events");
  const isServicesActive =
    pathname.startsWith("/tutoring") || pathname.startsWith("/db-cafe");
  const isMembershipActive = pathname.startsWith("/requirements");
  const isAboutActive =
    pathname.startsWith("/leadership") ||
    pathname.startsWith("/awards") ||
    pathname.startsWith("/companies") ||
    pathname.startsWith("/documents");
  const isPortalActive =
    pathname.startsWith("/progress") ||
    pathname.startsWith("/profile") ||
    pathname.startsWith("/members") ||
    pathname.startsWith("/elections") ||
    pathname.startsWith("/photocomp") ||
    pathname.startsWith("/reimbursements");
  const isAdminActive = pathname.startsWith("/admin");

  const toggleMenu = (menu: Exclude<OpenMenu, null>) => {
    setOpenMenu((prev) => (prev === menu ? null : menu));
  };

  function renderDropdown(
    key: Exclude<OpenMenu, null | "account">,
    label: string,
    isActive: boolean,
    items: NavMenuItem[],
    alignRight = false,
    accentBlue = false
  ) {
    const isOpen = openMenu === key;
    return (
      <div className="relative h-full">
        <button
          ref={(el) => {
            menuTriggerRefs.current[key] = el;
          }}
          type="button"
          onClick={() => toggleMenu(key)}
          aria-expanded={isOpen}
          aria-haspopup="menu"
          className="inline-flex h-full items-center gap-1 border-b-2 uppercase tracking-wider transition-colors hover:opacity-80"
          style={{
            borderColor: isActive || isOpen ? "var(--brand-gold)" : "transparent",
            color:
              isActive || isOpen
                ? "var(--text-primary)"
                : accentBlue
                  ? "var(--brand-ieee-blue)"
                  : "var(--text-muted)",
          }}
        >
          <span>{label}</span>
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
            className={`absolute ${alignRight ? "right-0" : "left-0"} top-full z-40 mt-px w-72 border shadow-lg`}
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
              borderTop: accentBlue ? "2px solid #00629B" : "2px solid #FFC72C",
            }}
          >
            <div className="divide-y" style={{ borderColor: "var(--border-rule)" }}>
              {items.map((item) => {
                const active =
                  item.href === "/requirements"
                    ? pathname === "/requirements"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    role="menuitem"
                    onClick={() => setOpenMenu(null)}
                    className="block px-4 py-3 normal-case tracking-normal transition-colors hover:bg-[var(--bg-surface)]"
                    style={{
                      borderColor: "var(--border-rule)",
                      borderLeft: active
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
  }

  const portalItems: NavMenuItem[] = [
    ...(showProgress
      ? [
          {
            href: "/progress",
            label: "My Progress",
            description: "Credits, shifts & semester checklist",
          },
        ]
      : []),
    {
      href: "/profile",
      label: "My Profile",
      description: "Courses taken, privacy, résumé & member details",
    },
    {
      href: "/members",
      label: "Member Directory",
      description: "Browse chapter roster, courses & contact info",
    },
    ...(showProgress
      ? [
          {
            href: "/elections",
            label: "Voting & Elections",
            description: "Chapter polls, bylaws votes & officer elections",
          },
          {
            href: "/photocomp",
            label: "Photocomp",
            description: "Chapter photo submissions & member gallery",
          },
          {
            href: "/reimbursements",
            label: "Reimbursements",
            description: "Submit receipts & confirm event financials",
          },
        ]
      : []),
  ];

  return (
    <header
      ref={headerRef}
      className={`${
        (realIsAdmin || realIsOfficer) && viewAs ? "relative" : "sticky top-0"
      } z-30 border-b transition-shadow ${scrolled ? "shadow-sm" : ""}`}
      style={{
        backgroundColor: "var(--bg-canvas)",
        borderColor: "var(--border-rule)",
      }}
    >
      <div className="mx-auto flex h-[68px] w-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-10 xl:px-14">
        <Link
          href="/"
          aria-label="IEEE-Eta Kappa Nu Beta Epsilon Chapter Home"
          className="inline-flex min-h-[44px] items-center shrink-0"
        >
          <ChapterLockup />
        </Link>

        {/* Audience-Grouped Desktop Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex h-full items-center gap-4 lg:gap-6 font-ui text-xs font-semibold uppercase tracking-wider"
        >
          <Link
            href="/events"
            aria-current={isEventsActive ? "page" : undefined}
            className="inline-flex h-full items-center border-b-2 transition-colors hover:opacity-80"
            style={{
              borderColor: isEventsActive ? "var(--brand-gold)" : "transparent",
              color: isEventsActive ? "var(--text-primary)" : "var(--text-muted)",
            }}
          >
            Events
          </Link>

          {renderDropdown("services", "Services", isServicesActive, SERVICES_LINKS)}

          <Link
            href="/requirements"
            aria-current={isMembershipActive ? "page" : undefined}
            className="inline-flex h-full items-center border-b-2 transition-colors hover:opacity-80"
            style={{
              borderColor: isMembershipActive ? "var(--brand-gold)" : "transparent",
              color: isMembershipActive ? "var(--text-primary)" : "var(--text-muted)",
            }}
          >
            Requirements
          </Link>

          {renderDropdown("about", "About", isAboutActive, ABOUT_LINKS)}

          {profile &&
            renderDropdown(
              "portal",
              "Portal",
              isPortalActive,
              portalItems,
              true,
              true
            )}

          {showAdmin && (
            <Link
              href="/admin"
              aria-current={isAdminActive ? "page" : undefined}
              className="inline-flex h-full items-center gap-1.5 border-b-2 transition-colors hover:opacity-80"
              style={{
                borderColor: isAdminActive ? "var(--brand-gold)" : "transparent",
                color: isAdminActive
                  ? "var(--text-primary)"
                  : "var(--brand-ieee-blue)",
              }}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden={true} />
              <span className="hidden xl:inline">Officer Console</span>
              <span className="xl:hidden">Console</span>
            </Link>
          )}
        </nav>

        {/* Compact Desktop Utility Actions */}
        <div className="hidden md:flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openPalette}
            aria-label="Open Quick Jump command palette (Cmd+K or /)"
            title="Quick Jump (⌘K or /)"
            className="inline-flex min-h-[44px] items-center gap-2 border px-2.5 font-tech text-xs transition-colors hover:opacity-80"
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--text-muted)",
              backgroundColor: "var(--bg-canvas)",
            }}
          >
            <Search className="h-3.5 w-3.5" aria-hidden={true} />
            <kbd className="font-tech text-xs font-semibold">⌘K</kbd>
          </button>

          <ThemeToggle compact={true} />

          {profile && <NotificationBell />}

          {profile ? (
            <div className="relative">
              <button
                ref={(el) => {
                  menuTriggerRefs.current.account = el;
                }}
                type="button"
                onClick={() => toggleMenu("account")}
                aria-expanded={openMenu === "account"}
                aria-haspopup="menu"
                className="inline-flex min-h-[44px] max-w-[160px] items-center gap-1.5 bg-[#002855] px-3.5 font-ui text-xs font-semibold text-white transition-colors hover:bg-[#001B3A]"
              >
                <span className="truncate">{profile.uniqname ?? profile.email}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 text-[#FFC72C] transition-transform ${
                    openMenu === "account" ? "rotate-180" : ""
                  }`}
                  aria-hidden={true}
                />
              </button>

              {openMenu === "account" && (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-40 mt-1 w-64 border shadow-lg"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    borderTop: "2px solid #FFC72C",
                  }}
                >
                  <div
                    className="border-b px-4 py-3"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  >
                    <div
                      className="truncate font-ui text-xs font-bold"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {profile.full_name || profile.uniqname || profile.email}
                    </div>
                    <div
                      className="truncate font-tech text-xs"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {profile.email}
                    </div>
                    <div
                      className="mt-1 inline-block font-tech text-xs font-bold uppercase tracking-widest"
                      style={{ color: "var(--brand-ieee-blue)" }}
                    >
                      {getRoleSummary(profile)}
                    </div>
                  </div>

                  <div className="py-1">
                    <Link
                      href="/profile"
                      role="menuitem"
                      onClick={() => setOpenMenu(null)}
                      className="flex min-h-[44px] items-center gap-2.5 px-4 font-ui text-xs font-semibold transition-colors hover:bg-[var(--bg-surface)]"
                      style={{ color: "var(--text-primary)" }}
                    >
                      <User className="h-3.5 w-3.5" aria-hidden={true} />
                      <span>My Profile</span>
                    </Link>

                    {showProgress && (
                      <>
                        <Link
                          href="/progress"
                          role="menuitem"
                          onClick={() => setOpenMenu(null)}
                          className="flex min-h-[44px] items-center gap-2.5 px-4 font-ui text-xs font-semibold transition-colors hover:bg-[var(--bg-surface)]"
                          style={{ color: "var(--text-primary)" }}
                        >
                          <BarChart3 className="h-3.5 w-3.5" aria-hidden={true} />
                          <span>My Progress</span>
                        </Link>
                        <Link
                          href="/reimbursements"
                          role="menuitem"
                          onClick={() => setOpenMenu(null)}
                          className="flex min-h-[44px] items-center gap-2.5 px-4 font-ui text-xs font-semibold transition-colors hover:bg-[var(--bg-surface)]"
                          style={{ color: "var(--text-primary)" }}
                        >
                          <Receipt className="h-3.5 w-3.5" aria-hidden={true} />
                          <span>Reimbursements</span>
                        </Link>
                      </>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenu(null);
                        openShortcuts();
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between px-4 font-ui text-xs font-semibold transition-colors hover:bg-[var(--bg-surface)]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Keyboard className="h-3.5 w-3.5" aria-hidden={true} />
                        <span>Shortcuts</span>
                      </span>
                      <kbd
                        className="border px-1.5 py-0.5 font-tech text-xs"
                        style={{
                          borderColor: "var(--border-rule)",
                          color: "var(--text-muted)",
                        }}
                      >
                        ?
                      </kbd>
                    </button>
                  </div>

                  {(realIsAdmin || realIsOfficer) && (
                    <div
                      className="border-t px-4 py-3 space-y-1.5"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      <label
                        htmlFor="header-view-as-select"
                        className="flex items-center gap-1.5 font-tech text-xs font-bold uppercase tracking-wider"
                        style={{ color: "var(--text-muted)" }}
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden={true} />
                        <span>View As Role</span>
                      </label>
                      <div className="relative">
                        <select
                          id="header-view-as-select"
                          value={viewAs ?? ""}
                          disabled={viewAsPending}
                          onChange={(e) => void handleViewAsChange(e.target.value)}
                          className="min-h-[44px] w-full appearance-none border pl-3 pr-10 font-ui text-xs font-semibold disabled:opacity-60"
                          style={{
                            borderColor: "var(--border-rule)",
                            backgroundColor: "var(--bg-surface)",
                            color: "var(--text-primary)",
                          }}
                        >
                          <option value="">
                            {realIsAdmin ? "My Admin View" : "My Officer View"}
                          </option>
                          {getAllowedViewAsOptions(realIsAdmin, realIsOfficer).map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                          style={{ color: "var(--text-muted)" }}
                          aria-hidden={true}
                        />
                      </div>
                    </div>
                  )}

                  <div
                    className="border-t p-2"
                    style={{ borderColor: "var(--border-rule)" }}
                  >
                    <form action="/auth/signout" method="post">
                      <button
                        type="submit"
                        role="menuitem"
                        className="flex min-h-[44px] w-full items-center gap-2.5 px-2 font-ui text-xs font-semibold transition-colors hover:bg-[var(--bg-surface)]"
                        style={{ color: "var(--brand-scarlet)" }}
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden={true} />
                        <span>Sign Out</span>
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center bg-[#002855] px-4 font-ui text-xs font-semibold text-white transition-colors hover:bg-[#001B3A]"
            >
              Sign In
            </Link>
          )}
        </div>

        {/* Mobile Actions (>= 44x44px accessible touch targets) */}
        <div className="flex md:hidden items-center gap-2">
          <button
            type="button"
            onClick={openPalette}
            aria-label="Open Quick Jump search"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border"
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--text-primary)",
            }}
          >
            <Search className="h-4 w-4" aria-hidden={true} />
          </button>
          <ThemeToggle compact={true} />
          {profile && <NotificationBell />}
          <button
            ref={mobileToggleRef}
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border"
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--text-primary)",
            }}
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden={true} />
            ) : (
              <Menu className="h-5 w-5" aria-hidden={true} />
            )}
          </button>
        </div>
      </div>

      {/* Accessible Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          ref={mobileDrawerRef}
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="md:hidden max-h-[calc(100svh-74px)] overflow-y-auto overscroll-contain border-t"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--border-rule)",
          }}
        >
          <nav
            aria-label="Mobile navigation"
            className="flex flex-col divide-y font-ui text-xs font-bold uppercase tracking-wider"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <Link
              href="/events"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[48px] items-center justify-between px-4 sm:px-6"
              style={{
                borderColor: "var(--border-rule)",
                borderLeft: isEventsActive
                  ? "3px solid var(--brand-gold)"
                  : "3px solid transparent",
              }}
            >
              <span>Events</span>
              <span style={{ color: "var(--brand-ieee-blue)" }} aria-hidden="true">
                →
              </span>
            </Link>

            <Link
              href="/requirements"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[48px] items-center justify-between px-4 sm:px-6"
              style={{
                borderColor: "var(--border-rule)",
                borderLeft: isMembershipActive
                  ? "3px solid var(--brand-gold)"
                  : "3px solid transparent",
              }}
            >
              <span>Requirements (Join / Active)</span>
              <span style={{ color: "var(--brand-ieee-blue)" }} aria-hidden="true">
                →
              </span>
            </Link>

            {[
              { label: "Services", items: SERVICES_LINKS },
              { label: "About", items: ABOUT_LINKS },
            ].map((section) => (
              <React.Fragment key={section.label}>
                <div
                  className="px-4 py-2 font-tech text-xs font-bold uppercase tracking-widest sm:px-6"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-muted)",
                    borderColor: "var(--border-rule)",
                  }}
                >
                  {section.label}
                </div>
                {section.items.map((item) => {
                  const active =
                    item.href === "/requirements"
                      ? pathname === "/requirements"
                      : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className="flex min-h-[48px] items-center justify-between px-4 sm:px-6"
                      style={{
                        borderColor: "var(--border-rule)",
                        borderLeft: active
                          ? "3px solid var(--brand-gold)"
                          : "3px solid transparent",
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
              </React.Fragment>
            ))}

            {profile && (
              <>
                <div
                  className="px-4 py-2 font-tech text-xs font-bold uppercase tracking-widest sm:px-6"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-muted)",
                    borderColor: "var(--border-rule)",
                  }}
                >
                  Member Portal
                </div>
                {portalItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[48px] items-center justify-between px-4 sm:px-6"
                    style={{
                      borderColor: "var(--border-rule)",
                      borderLeft: pathname.startsWith(item.href)
                        ? "3px solid var(--brand-gold)"
                        : "3px solid transparent",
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
                ))}
              </>
            )}

            {showAdmin && (
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[48px] items-center justify-between px-4 sm:px-6"
                style={{
                  borderColor: "var(--border-rule)",
                  color: "var(--brand-ieee-blue)",
                }}
              >
                <span>Officer Console</span>
                <span aria-hidden="true">→</span>
              </Link>
            )}

            {(realIsAdmin || realIsOfficer) && (
              <div
                className="px-4 py-3 space-y-1.5 sm:px-6"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <label
                  htmlFor="mobile-view-as-select"
                  className="flex items-center gap-1.5 font-tech text-xs font-bold uppercase tracking-wider"
                  style={{ color: "var(--text-muted)" }}
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>{realIsAdmin ? "Admin Preview (View As)" : "Officer Preview (View As)"}</span>
                </label>
                <div className="relative">
                  <select
                    id="mobile-view-as-select"
                    value={viewAs ?? ""}
                    disabled={viewAsPending}
                    onChange={(e) => void handleViewAsChange(e.target.value)}
                    className="min-h-[44px] w-full appearance-none border pl-3 pr-10 font-ui text-xs font-semibold normal-case tracking-normal disabled:opacity-60"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <option value="">
                      {realIsAdmin ? "My Admin View" : "My Officer View"}
                    </option>
                    {getAllowedViewAsOptions(realIsAdmin, realIsOfficer).map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                    style={{ color: "var(--text-muted)" }}
                    aria-hidden={true}
                  />
                </div>
              </div>
            )}

            {profile ? (
              <form
                action="/auth/signout"
                method="post"
                className="px-4 py-3 sm:px-6"
              >
                <button
                  type="submit"
                  className="flex min-h-[44px] w-full items-center justify-center border font-tech text-xs font-bold uppercase tracking-wider"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  Sign Out ({profile.uniqname ?? profile.email})
                </button>
              </form>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[48px] items-center justify-between px-4 sm:px-6 font-bold"
                style={{ backgroundColor: "#002855", color: "#FFC72C" }}
              >
                <span>Sign In (@umich.edu)</span>
                <span aria-hidden="true">→</span>
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
