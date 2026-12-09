import type { Metadata } from "next";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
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
} from "@/lib/auth/policy";
import { AdminSidebar } from "@/components/admin/admin-sidebar";

export const metadata: Metadata = {
  title: "Officer Console",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const profile = await getCurrentProfile();

  if (!profile || !canAccessAdminConsole(profile)) {
    return children;
  }

  const permissions = {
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

  let activeSemesterName: string | null = null;
  const badges = {
    pendingElecteeRequests: 0,
    pendingSubmissions: 0,
    pendingAttendance: 0,
    openVotes: 0,
  };

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const [semRes, reqRes, subRes, attRes, elecRes, pollRes] =
      await Promise.all([
        supabase
          .from("semesters")
          .select("name")
          .eq("is_active", true)
          .maybeSingle(),
        permissions.canManageMembers
          ? supabase
              .from("electee_requests")
              .select("id", { count: "exact", head: true })
              .eq("status", "pending")
          : Promise.resolve({ count: 0 }),
        permissions.canManageProgress
          ? supabase
              .from("requirement_submissions")
              .select("id", { count: "exact", head: true })
              .eq("status", "pending")
          : Promise.resolve({ count: 0 }),
        permissions.canCreateEvents
          ? supabase
              .from("event_registrations")
              .select("id", { count: "exact", head: true })
              .eq("attendance_status", "pending")
              .eq("rsvp_status", "registered")
          : Promise.resolve({ count: 0 }),
        permissions.canManageElections
          ? supabase
              .from("elections")
              .select("id", { count: "exact", head: true })
              .in("status", ["nominations_open", "voting_open"])
          : Promise.resolve({ count: 0 }),
        permissions.canManageElections
          ? supabase
              .from("polls")
              .select("id", { count: "exact", head: true })
              .eq("status", "open")
          : Promise.resolve({ count: 0 }),
      ]);

    activeSemesterName = (semRes.data?.name as string | undefined) ?? null;
    badges.pendingElecteeRequests = reqRes.count ?? 0;
    badges.pendingSubmissions = subRes.count ?? 0;
    badges.pendingAttendance = attRes.count ?? 0;
    badges.openVotes = (elecRes.count ?? 0) + (pollRes.count ?? 0);
  }

  const roleLabel = profile.is_admin
    ? "Admin"
    : profile.is_advisor
      ? "Advisor"
      : profile.officer_title || "Officer";

  return (
    <div className="flex min-h-[calc(100dvh-68px)] flex-col lg:flex-row">
      <AdminSidebar
        roleLabel={roleLabel}
        email={profile.email}
        activeSemesterName={activeSemesterName}
        permissions={permissions}
        badges={badges}
      />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
