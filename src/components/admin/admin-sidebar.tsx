"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  BarChart3,
  Briefcase,
  Calendar,
  Camera,
  ChevronDown,
  Coffee,
  DollarSign,
  Eye,
  FileText,
  Globe,
  LayoutDashboard,
  Mail,
  Menu,
  MessageSquare,
  SlidersHorizontal,
  Terminal,
  Users,
  Vote,
  X,
} from "lucide-react";
import { useAuthProfile } from "@/components/providers/auth-profile-provider";
import { getAllowedViewAsOptions } from "@/lib/auth/view-as";
import { setViewAsRoleAction } from "@/app/admin/view-as-actions";

export interface AdminNavPermissions {
  canManageMembers: boolean;
  canViewRoster: boolean;
  canCreateEvents: boolean;
  canManageProgress: boolean;
  canManageResumes: boolean;
  canManageElections: boolean;
  canEditContent: boolean;
  canManageDbCafe: boolean;
  canManagePhotocomp: boolean;
  canManageNationals: boolean;
  isAdmin: boolean;
  isAdvisor: boolean;
  isOfficer?: boolean;
}

export interface AdminBadgeCounts {
  pendingElecteeRequests: number;
  pendingSubmissions: number;
  pendingAttendance: number;
  openVotes: number;
  pendingReimbursements?: number;
  openFeedback?: number;
}

interface SidebarItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  visible: boolean;
  badge?: number;
  externalQuickLink?: { href: string; label: string };
}

interface SidebarGroup {
  label: string;
  items: SidebarItem[];
}

interface AdminSidebarProps {
  roleLabel: string;
  email: string;
  activeSemesterName: string | null;
  permissions: AdminNavPermissions;
  badges: AdminBadgeCounts;
}

export function AdminSidebar({
  roleLabel,
  email,
  activeSemesterName,
  permissions,
  badges,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { realIsAdmin, realIsOfficer, viewAs, refreshProfile } = useAuthProfile();
  const allowedViewAsOptions = getAllowedViewAsOptions(
    realIsAdmin || permissions.isAdmin,
    realIsOfficer || !permissions.isAdmin
  );
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [viewAsPending, setViewAsPending] = React.useState(false);

  const handleViewAsChange = async (nextRole: string) => {
    setViewAsPending(true);
    try {
      const res = await setViewAsRoleAction(nextRole || null);
      if (res.ok) {
        setMobileOpen(false);
        await refreshProfile();
        router.refresh();
      }
    } finally {
      setViewAsPending(false);
    }
  };

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const isOfficer = Boolean(
    permissions.isOfficer ?? (realIsOfficer && (!viewAs || viewAs === "officer"))
  );
  const canSeeOfficerPages = permissions.isAdmin || isOfficer;

  const groups: SidebarGroup[] = [
    {
      label: "Overview",
      items: [
        {
          href: "/admin",
          label: "Dashboard",
          icon: LayoutDashboard,
          visible: true,
        },
      ],
    },
    {
      label: "People & Progress",
      items: [
        {
          href: "/admin/members",
          label: "Members & Roles",
          icon: Users,
          visible: permissions.canManageMembers || permissions.canViewRoster,
          badge: badges.pendingElecteeRequests,
        },
        {
          href: "/admin/progress",
          label: "Progress Matrix",
          icon: BarChart3,
          visible: permissions.canManageProgress,
          badge: badges.pendingSubmissions,
        },
        {
          href: "/admin/semesters",
          label: "Semesters & Rules",
          icon: SlidersHorizontal,
          visible: permissions.canManageProgress || permissions.canEditContent,
        },
      ],
    },
    {
      label: "Events & Voting",
      items: [
        {
          href: "/admin/events",
          label: "Events & Shifts",
          icon: Calendar,
          visible: permissions.canCreateEvents,
          badge: badges.pendingAttendance,
        },
        {
          href: "/admin/elections",
          label: "Voting & Elections",
          icon: Vote,
          visible: permissions.canManageElections,
          badge: badges.openVotes,
        },
      ],
    },
    {
      label: "Services & External",
      items: [
        {
          href: "/admin/resumes",
          label: "Corporate Résumés",
          icon: Briefcase,
          visible: permissions.canManageResumes,
        },
        {
          href: "/admin/sponsors",
          label: "Sponsors",
          icon: Award,
          visible: permissions.canEditContent,
        },
        {
          href: "/admin/db-cafe",
          label: "dB Cafe & POS",
          icon: Coffee,
          visible: permissions.canManageDbCafe || permissions.canEditContent,
          externalQuickLink: permissions.canManageDbCafe
            ? { href: "/db-cafe/pos", label: "POS" }
            : undefined,
        },
        {
          href: "/admin/finance",
          label: "Treasury & Finance",
          icon: DollarSign,
          visible: canSeeOfficerPages,
          badge: badges.pendingReimbursements,
        },
        {
          href: "/admin/photocomp",
          label: "Photocomp",
          icon: Camera,
          visible: permissions.canManagePhotocomp,
        },
        {
          href: "/admin/nationals",
          label: "Nationals Hub",
          icon: Globe,
          visible: permissions.canManageNationals,
        },
      ],
    },
    {
      label: "Website & Comms",
      items: [
        {
          href: "/admin/announcements",
          label: "Announcements",
          icon: Mail,
          visible: permissions.canManageMembers,
        },
        {
          href: "/admin/content",
          label: "Content & Awards",
          icon: FileText,
          visible: permissions.canEditContent,
        },
        {
          href: "/admin/leadership",
          label: "Leadership",
          icon: Users,
          visible: permissions.canEditContent,
        },
        {
          href: "/admin/feedback",
          label: "Feedback & Issues",
          icon: MessageSquare,
          visible: canSeeOfficerPages,
          badge: badges.openFeedback,
        },
        {
          href: "/admin/mcp",
          label: "MCP Log",
          icon: Terminal,
          visible:
            permissions.isAdmin ||
            permissions.isAdvisor ||
            permissions.canViewRoster,
        },
      ],
    },
  ];

  const visibleGroups = groups
    .map((g) => ({ ...g, items: g.items.filter((i) => i.visible) }))
    .filter((g) => g.items.length > 0);

  const navContent = (
    <div className="flex flex-col gap-4">
      <div className="space-y-4">
        <div
          className="border-b pb-3 space-y-0.5"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <div
            className="font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Officer Console
          </div>
          <div className="truncate font-ui text-sm font-bold">{roleLabel}</div>
          <div
            className="truncate font-tech text-xs"
            style={{ color: "var(--text-muted)" }}
          >
            {email}
          </div>
          {activeSemesterName && (
            <div
              className="pt-1 font-tech text-xs font-semibold tabular-nums"
              style={{ color: "var(--brand-gold-ink)" }}
            >
              Active Term: {activeSemesterName}
            </div>
          )}
        </div>

        <nav aria-label="Officer Console sections" className="space-y-3.5">
          {visibleGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              <div
                className="px-2.5 font-tech text-xs font-bold uppercase tracking-widest"
                style={{ color: "var(--text-muted)" }}
              >
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active =
                    item.href === "/admin"
                      ? pathname === "/admin"
                      : pathname.startsWith(item.href);
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.href}
                      className="flex items-center justify-between gap-1"
                    >
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className="flex min-h-[44px] flex-1 items-center justify-between gap-2 px-2.5 font-ui text-sm font-medium transition-colors hover:bg-[var(--bg-canvas)]"
                        style={{
                          backgroundColor: active
                            ? "var(--bg-canvas)"
                            : "transparent",
                          borderLeft: active
                            ? "3px solid var(--brand-gold)"
                            : "3px solid transparent",
                          color: active
                            ? "var(--text-primary)"
                            : "var(--text-secondary)",
                          fontWeight: active ? 700 : 500,
                        }}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {typeof item.badge === "number" && item.badge > 0 && (
                          <span className="shrink-0 bg-[#FFC72C] px-1.5 py-0.5 font-tech text-xs font-bold tabular-nums text-[#002855]">
                            {item.badge}
                          </span>
                        )}
                      </Link>
                      {item.externalQuickLink && (
                        <Link
                          href={item.externalQuickLink.href}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border px-2.5 font-tech text-xs font-bold uppercase hover:opacity-80"
                          style={{
                            borderColor: "var(--brand-gold)",
                            color: "var(--brand-gold-ink)",
                          }}
                          title="Launch dB Cafe POS Register"
                        >
                          {item.externalQuickLink.label}
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {allowedViewAsOptions.length > 0 && (
          <div
            className="border-t pt-3 space-y-1.5"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <label
              htmlFor="admin-sidebar-view-as"
              className="flex items-center gap-1.5 px-2.5 font-tech text-xs font-bold uppercase tracking-widest"
              style={{ color: "var(--text-muted)" }}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden={true} />
              <span>View Site As</span>
            </label>
            <div className="relative">
              <select
                id="admin-sidebar-view-as"
                value={viewAs ?? ""}
                disabled={viewAsPending}
                onChange={(e) => void handleViewAsChange(e.target.value)}
                className="min-h-[44px] w-full appearance-none border pl-3 pr-10 font-ui text-xs font-semibold disabled:opacity-60"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-canvas)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="">
                  {permissions.isAdmin ? "My Admin View" : "My Officer View"}
                </option>
                {allowedViewAsOptions.map((opt) => (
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
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile / Tablet Toggle Bar */}
      <div
        className="flex items-center justify-between border-b px-4 py-2.5 lg:hidden"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="font-ui text-sm font-bold">
          Officer Console{" "}
          {activeSemesterName && (
            <span
              className="ml-1 font-tech text-xs font-normal"
              style={{ color: "var(--text-muted)" }}
            >
              · {activeSemesterName}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          className="inline-flex min-h-[44px] items-center gap-2 border px-3 font-ui text-xs font-semibold"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-canvas)",
          }}
        >
          {mobileOpen ? (
            <>
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Close Menu</span>
            </>
          ) : (
            <>
              <Menu className="h-4 w-4" aria-hidden="true" />
              <span>Console Menu</span>
            </>
          )}
        </button>
      </div>

      {mobileOpen && (
        <div
          className="border-b p-4 lg:hidden"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-rule)",
          }}
        >
          {navContent}
        </div>
      )}

      {/* Desktop Sticky Left Sidebar */}
      <aside
        className="hidden lg:block w-64 shrink-0 border-r"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="sticky top-[68px] px-4 pt-4 pb-8">
          {navContent}
        </div>
      </aside>
    </>
  );
}
