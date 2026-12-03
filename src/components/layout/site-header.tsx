"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { ChapterLockup } from "@/components/ui/chapter-lockup";
import { ThemeToggle } from "./theme-toggle";
import type { UserProfile } from "@/lib/auth/policy";
import { canAccessAdminConsole, isHknMember } from "@/lib/auth/policy";
import { useFocusTrap } from "@/lib/a11y/use-focus-trap";

interface SiteHeaderProps {
  profile: UserProfile | null;
}

const PUBLIC_LINKS = [
  { href: "/services", label: "Services" },
  { href: "/requirements", label: "Requirements" },
  { href: "/events", label: "Events" },
  { href: "/leadership", label: "Leadership" },
  { href: "/companies", label: "Companies" },
];

export function SiteHeader({ profile }: SiteHeaderProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const mobileToggleRef = React.useRef<HTMLButtonElement | null>(null);
  const mobileDrawerRef = React.useRef<HTMLDivElement | null>(null);
  const showAdmin = canAccessAdminConsole(profile);
  const showProgress = isHknMember(profile);

  const closeMobile = React.useCallback(() => setMobileOpen(false), []);
  useFocusTrap(mobileOpen, mobileDrawerRef, closeMobile, mobileToggleRef);

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <header
      className="sticky top-0 z-30 border-b"
      style={{
        backgroundColor: "var(--bg-canvas)",
        borderColor: "var(--border-rule)",
      }}
    >
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label="IEEE-Eta Kappa Nu Beta Epsilon Chapter Home"
          className="inline-flex min-h-[44px] items-center shrink-0"
        >
          <ChapterLockup />
        </Link>

        {/* Full-Width Desktop Underline Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex h-full items-center gap-4 xl:gap-5 font-ui text-xs font-semibold uppercase tracking-wider"
        >
          {PUBLIC_LINKS.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.label}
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
          {profile && (
            <Link
              href="/members"
              className="inline-flex h-full items-center border-b-2 transition-colors hover:opacity-80"
              style={{
                borderColor: pathname.startsWith("/members")
                  ? "var(--brand-gold)"
                  : "transparent",
                color: pathname.startsWith("/members")
                  ? "var(--text-primary)"
                  : "var(--text-muted)",
              }}
            >
              Directory
            </Link>
          )}
          {showProgress && (
            <>
              <Link
                href="/progress"
                className="inline-flex h-full items-center border-b-2 transition-colors hover:opacity-80"
                style={{
                  borderColor: pathname.startsWith("/progress")
                    ? "var(--brand-gold)"
                    : "transparent",
                  color: pathname.startsWith("/progress")
                    ? "var(--text-primary)"
                    : "var(--text-muted)",
                }}
              >
                Progress
              </Link>
              <Link
                href="/elections"
                className="inline-flex h-full items-center border-b-2 transition-colors hover:opacity-80"
                style={{
                  borderColor: pathname.startsWith("/elections")
                    ? "var(--brand-gold)"
                    : "transparent",
                  color: pathname.startsWith("/elections")
                    ? "var(--text-primary)"
                    : "var(--text-muted)",
                }}
              >
                Elections
              </Link>
            </>
          )}
          {showAdmin && (
            <Link
              href="/admin"
              className="inline-flex h-full items-center border-b-2 transition-colors hover:opacity-80"
              style={{
                borderColor: pathname.startsWith("/admin")
                  ? "var(--brand-gold)"
                  : "transparent",
                color: pathname.startsWith("/admin")
                  ? "var(--text-primary)"
                  : "var(--brand-ieee-blue)",
              }}
            >
              Admin
            </Link>
          )}
        </nav>

        {/* Desktop Utility Actions */}
        <div className="hidden lg:flex items-center gap-2 xl:gap-3 shrink-0">
          <ThemeToggle />
          {profile ? (
            <div className="flex items-center gap-2">
              <Link
                href="/profile"
                className="inline-flex min-h-[44px] max-w-[140px] items-center px-3 font-ui text-xs font-bold uppercase tracking-wider text-white"
                style={{
                  backgroundColor: "#002855",
                  borderBottom: "3px solid #FFC72C",
                }}
              >
                <span className="truncate">{profile.uniqname ?? profile.email}</span>
              </Link>
              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center border px-3 font-tech text-xs font-semibold uppercase tracking-wider hover:opacity-80"
                  style={{
                    borderColor: "var(--border-rule)",
                    color: "var(--text-secondary)",
                  }}
                >
                  Sign Out
                </button>
              </form>
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90"
              style={{
                backgroundColor: "#002855",
                borderBottom: "3px solid #FFC72C",
              }}
            >
              Sign In
            </Link>
          )}
        </div>

        {/* Mobile Actions (>= 44x44px accessible touch targets) */}
        <div className="flex lg:hidden items-center gap-2">
          <ThemeToggle />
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
          className="lg:hidden border-t"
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
            {PUBLIC_LINKS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[48px] items-center justify-between px-4 sm:px-6"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <span>{item.label}</span>
                <span style={{ color: "var(--brand-ieee-blue)" }} aria-hidden="true">
                  →
                </span>
              </Link>
            ))}

            {profile && (
              <>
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
                      <span>Elections</span>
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
                <span>Admin Console</span>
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
