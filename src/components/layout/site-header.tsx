"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  Keyboard,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { ChapterLockup } from "@/components/ui/chapter-lockup";
import { ThemeToggle } from "./theme-toggle";
import { useShortcutOverlay } from "./keyboard-shortcuts";
import { useAuthProfile } from "@/components/providers/auth-profile-provider";
import type { UserProfile } from "@/lib/auth/policy";
import { canAccessAdminConsole, isHknMember } from "@/lib/auth/policy";
import { useFocusTrap } from "@/lib/a11y/use-focus-trap";

interface SiteHeaderProps {
  profile?: UserProfile | null;
}

const DIRECT_LINKS = [
  { href: "/tutoring", label: "Tutoring" },
  { href: "/db-cafe", label: "dB Cafe" },
  { href: "/requirements", label: "Requirements" },
  { href: "/events", label: "Events" },
];

const CHAPTER_LINKS = [
  {
    href: "/leadership",
    label: "Leadership",
    description: "Executive Board, committee chairs & advisors",
  },
  {
    href: "/awards",
    label: "Awards & Traditions",
    description: "Key & Outstanding Chapter, Professor of the Year & Faculty Mixer",
  },
  {
    href: "/companies",
    label: "Companies & Events",
    description: "Corporate events, recruiting mixers & partners",
  },
  {
    href: "/documents",
    label: "Documents & Bylaws",
    description: "Chapter bylaws, constitution & governance docs",
  },
];

type OpenMenu = "chapter" | "portal" | "account" | null;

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
  const { profile: authProfile } = useAuthProfile();
  const profile = profileProp !== undefined ? profileProp : authProfile;
  const pathname = usePathname();
  const { openPalette, openShortcuts } = useShortcutOverlay();

  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [openMenu, setOpenMenu] = React.useState<OpenMenu>(null);
  const [scrolled, setScrolled] = React.useState(false);

  const headerRef = React.useRef<HTMLElement | null>(null);
  const mobileToggleRef = React.useRef<HTMLButtonElement | null>(null);
  const mobileDrawerRef = React.useRef<HTMLDivElement | null>(null);

  const showAdmin = canAccessAdminConsole(profile);
  const showProgress = isHknMember(profile);

  const closeMobile = React.useCallback(() => setMobileOpen(false), []);
  useFocusTrap(mobileOpen, mobileDrawerRef, closeMobile, mobileToggleRef);

  // Close menus on route change
  React.useEffect(() => {
    setMobileOpen(false);
    setOpenMenu(null);
  }, [pathname]);

  // Close desktop dropdowns on outside click or Escape
  React.useEffect(() => {
    if (!openMenu) return;

    const onPointerDown = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenu(null);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);

  // Subtle shadow when scrolled
  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isChapterActive =
    pathname.startsWith("/leadership") ||
    pathname.startsWith("/awards") ||
    pathname.startsWith("/companies") ||
    pathname.startsWith("/documents");
  const isPortalActive =
    pathname.startsWith("/members") ||
    pathname.startsWith("/progress") ||
    pathname.startsWith("/elections") ||
    pathname.startsWith("/photocomp") ||
    pathname.startsWith("/admin");

  const toggleMenu = (menu: Exclude<OpenMenu, null>) => {
    setOpenMenu((prev) => (prev === menu ? null : menu));
  };

  return (
    <header
      ref={headerRef}
      className={`sticky top-0 z-30 border-b transition-shadow ${
        scrolled ? "shadow-sm" : ""
      }`}
      style={{
        backgroundColor: "var(--bg-canvas)",
        borderColor: "var(--border-rule)",
      }}
    >
      <div className="mx-auto flex h-[68px] w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label="IEEE-Eta Kappa Nu Beta Epsilon Chapter Home"
          className="inline-flex min-h-[44px] items-center shrink-0"
        >
          <ChapterLockup />
        </Link>

        {/* Clean, Spacious Desktop Navigation (max 5 top-level items) */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex h-full items-center gap-6 font-ui text-xs font-semibold uppercase tracking-wider"
        >
          {DIRECT_LINKS.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="inline-flex h-full items-center border-b-2 transition-colors hover:opacity-80"
                style={{
                  borderColor: active ? "var(--brand-gold)" : "transparent",
                  color: active ? "var(--text-primary)" : "var(--text-muted)",
                }}
              >
                {item.label}
              </Link>
            );
          })}

          {/* Chapter Dropdown (Leadership + Companies) */}
          <div className="relative h-full">
            <button
              type="button"
              onClick={() => toggleMenu("chapter")}
              aria-expanded={openMenu === "chapter"}
              aria-haspopup="menu"
              className="inline-flex h-full items-center gap-1 border-b-2 uppercase tracking-wider transition-colors hover:opacity-80"
              style={{
                borderColor:
                  isChapterActive || openMenu === "chapter"
                    ? "var(--brand-gold)"
                    : "transparent",
                color:
                  isChapterActive || openMenu === "chapter"
                    ? "var(--text-primary)"
                    : "var(--text-muted)",
              }}
            >
              <span>Chapter</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  openMenu === "chapter" ? "rotate-180" : ""
                }`}
                aria-hidden={true}
              />
            </button>

            {openMenu === "chapter" && (
              <div
                role="menu"
                className="absolute left-0 top-full z-40 mt-px w-72 border shadow-lg"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  borderTop: "2px solid #FFC72C",
                }}
              >
                <div className="divide-y" style={{ borderColor: "var(--border-rule)" }}>
                  {CHAPTER_LINKS.map((item) => {
                    const active = pathname.startsWith(item.href);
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

          {/* Member Portal Dropdown (Directory, Progress, Elections, Admin) */}
          {profile && (
            <div className="relative h-full">
              <button
                type="button"
                onClick={() => toggleMenu("portal")}
                aria-expanded={openMenu === "portal"}
                aria-haspopup="menu"
                className="inline-flex h-full items-center gap-1 border-b-2 uppercase tracking-wider transition-colors hover:opacity-80"
                style={{
                  borderColor:
                    isPortalActive || openMenu === "portal"
                      ? "var(--brand-gold)"
                      : "transparent",
                  color:
                    isPortalActive || openMenu === "portal"
                      ? "var(--text-primary)"
                      : "var(--brand-ieee-blue)",
                }}
              >
                <span>Portal</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    openMenu === "portal" ? "rotate-180" : ""
                  }`}
                  aria-hidden={true}
                />
              </button>

              {openMenu === "portal" && (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-40 mt-px w-72 border shadow-lg"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    borderTop: "2px solid #00629B",
                  }}
                >
                  <div className="divide-y" style={{ borderColor: "var(--border-rule)" }}>
                    <Link
                      href="/members"
                      role="menuitem"
                      onClick={() => setOpenMenu(null)}
                      className="block px-4 py-3 normal-case tracking-normal transition-colors hover:bg-[var(--bg-surface)]"
                      style={{
                        borderColor: "var(--border-rule)",
                        borderLeft: pathname.startsWith("/members")
                          ? "3px solid var(--brand-gold)"
                          : "3px solid transparent",
                      }}
                    >
                      <div
                        className="font-ui text-xs font-bold uppercase tracking-wider"
                        style={{ color: "var(--text-primary)" }}
                      >
                        Member Directory
                      </div>
                      <div
                        className="mt-0.5 text-xs font-normal"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Browse chapter roster &amp; contact info
                      </div>
                    </Link>

                    {showProgress && (
                      <>
                        <Link
                          href="/progress"
                          role="menuitem"
                          onClick={() => setOpenMenu(null)}
                          className="block px-4 py-3 normal-case tracking-normal transition-colors hover:bg-[var(--bg-surface)]"
                          style={{
                            borderColor: "var(--border-rule)",
                            borderLeft: pathname.startsWith("/progress")
                              ? "3px solid var(--brand-gold)"
                              : "3px solid transparent",
                          }}
                        >
                          <div
                            className="font-ui text-xs font-bold uppercase tracking-wider"
                            style={{ color: "var(--text-primary)" }}
                          >
                            My Progress
                          </div>
                          <div
                            className="mt-0.5 text-xs font-normal"
                            style={{ color: "var(--text-muted)" }}
                          >
                            Credits, shifts &amp; semester checklist
                          </div>
                        </Link>
                        <Link
                          href="/elections"
                          role="menuitem"
                          onClick={() => setOpenMenu(null)}
                          className="block px-4 py-3 normal-case tracking-normal transition-colors hover:bg-[var(--bg-surface)]"
                          style={{
                            borderColor: "var(--border-rule)",
                            borderLeft: pathname.startsWith("/elections")
                              ? "3px solid var(--brand-gold)"
                              : "3px solid transparent",
                          }}
                        >
                          <div
                            className="font-ui text-xs font-bold uppercase tracking-wider"
                            style={{ color: "var(--text-primary)" }}
                          >
                            Voting &amp; Elections
                          </div>
                          <div
                            className="mt-0.5 text-xs font-normal"
                            style={{ color: "var(--text-muted)" }}
                          >
                            Chapter polls, bylaws votes &amp; officer elections
                          </div>
                        </Link>
                        <Link
                          href="/photocomp"
                          role="menuitem"
                          onClick={() => setOpenMenu(null)}
                          className="block px-4 py-3 normal-case tracking-normal transition-colors hover:bg-[var(--bg-surface)]"
                          style={{
                            borderColor: "var(--border-rule)",
                            borderLeft: pathname.startsWith("/photocomp")
                              ? "3px solid var(--brand-gold)"
                              : "3px solid transparent",
                          }}
                        >
                          <div
                            className="font-ui text-xs font-bold uppercase tracking-wider"
                            style={{ color: "var(--text-primary)" }}
                          >
                            Photocomp
                          </div>
                          <div
                            className="mt-0.5 text-xs font-normal"
                            style={{ color: "var(--text-muted)" }}
                          >
                            Chapter photo submissions &amp; member gallery
                          </div>
                        </Link>
                      </>
                    )}

                    {showAdmin && (
                      <Link
                        href="/admin"
                        role="menuitem"
                        onClick={() => setOpenMenu(null)}
                        className="block px-4 py-3 normal-case tracking-normal transition-colors hover:bg-[var(--bg-surface)]"
                        style={{
                          borderColor: "var(--border-rule)",
                          backgroundColor: pathname.startsWith("/admin")
                            ? "var(--bg-surface)"
                            : undefined,
                          borderLeft: pathname.startsWith("/admin")
                            ? "3px solid var(--brand-gold)"
                            : "3px solid var(--brand-ieee-blue)",
                        }}
                      >
                        <div
                          className="flex items-center gap-1.5 font-ui text-xs font-bold uppercase tracking-wider"
                          style={{ color: "var(--brand-ieee-blue)" }}
                        >
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden={true} />
                          <span>Officer &amp; Admin Console</span>
                        </div>
                        <div
                          className="mt-0.5 text-xs font-normal"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Members, events, progress, CMS &amp; broadcasts
                        </div>
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </nav>

        {/* Compact Desktop Utility Actions */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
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
            <kbd className="font-tech text-[11px] font-semibold">⌘K</kbd>
          </button>

          <ThemeToggle compact={true} />

          {profile ? (
            <div className="relative">
              <button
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
                      className="truncate font-tech text-[11px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {profile.email}
                    </div>
                    <div
                      className="mt-1 inline-block font-tech text-[10px] font-bold uppercase tracking-widest"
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

                    {showAdmin && (
                      <Link
                        href="/admin"
                        role="menuitem"
                        onClick={() => setOpenMenu(null)}
                        className="flex min-h-[44px] items-center gap-2.5 px-4 font-ui text-xs font-semibold transition-colors hover:bg-[var(--bg-surface)]"
                        style={{ color: "var(--brand-ieee-blue)" }}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden={true} />
                        <span>Officer Console</span>
                      </Link>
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
                        className="border px-1.5 py-0.5 font-tech text-[10px]"
                        style={{
                          borderColor: "var(--border-rule)",
                          color: "var(--text-muted)",
                        }}
                      >
                        ?
                      </kbd>
                    </button>
                  </div>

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
        <div className="flex lg:hidden items-center gap-2">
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
          className="lg:hidden max-h-[calc(100dvh-74px)] overflow-y-auto border-t"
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
            {[...DIRECT_LINKS, ...CHAPTER_LINKS].map((item) => {
              const active = pathname.startsWith(item.href);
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
                  <span style={{ color: "var(--brand-ieee-blue)" }} aria-hidden="true">
                    →
                  </span>
                </Link>
              );
            })}

            {profile && (
              <>
                <div
                  className="px-4 py-2 font-tech text-[11px] font-bold uppercase tracking-widest sm:px-6"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-muted)",
                    borderColor: "var(--border-rule)",
                  }}
                >
                  Member Portal
                </div>
                <Link
                  href="/members"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[48px] items-center justify-between px-4 sm:px-6"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  <span>Member Directory</span>
                  <span style={{ color: "var(--brand-ieee-blue)" }} aria-hidden="true">
                    →
                  </span>
                </Link>
                {showProgress && (
                  <>
                    <Link
                      href="/progress"
                      onClick={() => setMobileOpen(false)}
                      className="flex min-h-[48px] items-center justify-between px-4 sm:px-6"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      <span>My Progress</span>
                      <span style={{ color: "var(--brand-ieee-blue)" }} aria-hidden="true">
                        →
                      </span>
                    </Link>
                    <Link
                      href="/elections"
                      onClick={() => setMobileOpen(false)}
                      className="flex min-h-[48px] items-center justify-between px-4 sm:px-6"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      <span>Voting &amp; Elections</span>
                      <span style={{ color: "var(--brand-ieee-blue)" }} aria-hidden="true">
                        →
                      </span>
                    </Link>
                    <Link
                      href="/photocomp"
                      onClick={() => setMobileOpen(false)}
                      className="flex min-h-[48px] items-center justify-between px-4 sm:px-6"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      <span>Photocomp</span>
                      <span style={{ color: "var(--brand-ieee-blue)" }} aria-hidden="true">
                        →
                      </span>
                    </Link>
                  </>
                )}
                <Link
                  href="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[48px] items-center justify-between px-4 sm:px-6"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  <span>My Profile</span>
                  <span style={{ color: "var(--brand-ieee-blue)" }} aria-hidden="true">
                    →
                  </span>
                </Link>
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
                <span>Officer &amp; Admin Console</span>
                <span aria-hidden="true">→</span>
              </Link>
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
