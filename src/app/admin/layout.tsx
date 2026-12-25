import { Suspense } from "react";
import type { Metadata } from "next";
import { getCurrentProfile } from "@/lib/supabase/server";
import {
  canAccessAdminConsole,
  canCreateEvents,
  canEditSiteContent,
  canManageDbCafe,
  canManageElections,
  canManageMembers,
  canManageNationals,
  canManagePhotocomp,
  canManageProgress,
  canManageResumes,
  canViewRoster,
  type UserProfile,
} from "@/lib/auth/policy";
import {
  AdminSidebar,
  type AdminBadgeCounts,
  type AdminNavPermissions,
} from "@/components/admin/admin-sidebar";
import { getAdminSummaryCounts } from "@/lib/admin/counts";

export const metadata: Metadata = {
  title: "Officer Console",
  robots: {
    index: false,
    follow: false,
  },
};

const ZERO_BADGES: AdminBadgeCounts = {
  pendingElecteeRequests: 0,
  pendingSubmissions: 0,
  pendingAttendance: 0,
  openVotes: 0,
};

async function AdminSidebarWithCounts({
  profile,
  roleLabel,
  permissions,
}: {
  profile: UserProfile;
  roleLabel: string;
  permissions: AdminNavPermissions;
}) {
  const { activeSemesterName, badges } = await getAdminSummaryCounts(profile);

  return (
    <AdminSidebar
      roleLabel={roleLabel}
      email={profile.email}
      activeSemesterName={activeSemesterName}
      permissions={permissions}
      badges={badges}
    />
  );
}

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const profile = await getCurrentProfile();

  if (!profile || !canAccessAdminConsole(profile)) {
    return children;
  }

  const permissions: AdminNavPermissions = {
    canManageMembers: canManageMembers(profile),
    canViewRoster: canViewRoster(profile),
    canCreateEvents: canCreateEvents(profile),
    canManageProgress: canManageProgress(profile),
    canManageResumes: canManageResumes(profile),
    canManageElections: canManageElections(profile),
    canEditContent: canEditSiteContent(profile),
    canManageDbCafe: canManageDbCafe(profile),
    canManagePhotocomp: canManagePhotocomp(profile),
    canManageNationals: canManageNationals(profile),
    isAdmin: Boolean(profile.is_admin),
    isAdvisor: Boolean(profile.is_advisor),
  };

  const roleLabel = profile.is_admin
    ? "Admin"
    : profile.is_advisor
      ? "Advisor"
      : profile.officer_title || "Officer";

  return (
    <div className="flex min-h-[calc(100dvh-68px)] flex-col lg:flex-row">
      <Suspense
        fallback={
          <AdminSidebar
            roleLabel={roleLabel}
            email={profile.email}
            activeSemesterName={null}
            permissions={permissions}
            badges={ZERO_BADGES}
          />
        }
      >
        <AdminSidebarWithCounts
          profile={profile}
          roleLabel={roleLabel}
          permissions={permissions}
        />
      </Suspense>
      <div className="hkn-admin-main min-w-0 flex-1">{children}</div>
    </div>
  );
}
