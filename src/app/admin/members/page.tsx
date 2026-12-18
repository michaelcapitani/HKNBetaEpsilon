import { redirect } from "next/navigation";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import {
  canManageAdminFlags,
  canManageMembers,
  canViewRoster,
  type UserProfile,
} from "@/lib/auth/policy";
import type { ElecteeRequestRow } from "@/lib/members/types";
import type { SemesterRow } from "@/lib/progress/types";
import type { ElecteeInvitationRow } from "@/app/admin/members/invite-actions";
import { loadSemesters } from "@/lib/progress/queries";
import { HairlineSection } from "@/components/ui/hairline-section";
import { AdminSubnav } from "@/components/admin/admin-subnav";
import { MembersConsole } from "@/components/admin/members-console";
import {
  MemberRecognitionManager,
  type AdminAwardRow,
  type AdminOfficerHistoryRow,
} from "@/components/admin/member-recognition-manager";

export const dynamic = "force-dynamic";

export default async function AdminMembersPage() {
  const profile = await getCurrentProfile();

  if (!profile) {
    redirect("/login?next=/admin/members");
  }

  if (!canViewRoster(profile)) {
    return (
      <HairlineSection
        eyebrow="Access Restricted"
        eyebrowTone="scarlet"
        title="Roster Permissions Required"
      >
        <p className="max-w-xl text-sm" style={{ color: "var(--text-secondary)" }}>
          You need Officer, Advisor, Admin, or{" "}
          <code className="font-tech">can_manage_members</code> permissions to
          view the chapter member console.
        </p>
      </HairlineSection>
    );
  }

  const supabase = await createServerSupabaseClient();
  const semesters: SemesterRow[] = await loadSemesters();
  let profiles: UserProfile[] = [];
  let electeeRequests: ElecteeRequestRow[] = [];
  let memberAwards: AdminAwardRow[] = [];
  let memberOfficerHistory: AdminOfficerHistoryRow[] = [];
  let electeeInvitations: ElecteeInvitationRow[] = [];
  let invitationsTableReady = true;

  if (supabase) {
    const [
      { data: profileRows },
      { data: requestRows },
      { data: awardRows },
      { data: historyRows },
      { data: invitationRows, error: invitationError },
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id, auth_user_id, email, uniqname, full_name, avatar_url, membership_status, is_officer, officer_title, officer_description, is_advisor, is_admin, can_create_events, can_approve_any_attendance, can_edit_content, can_manage_members, can_manage_elections, can_manage_resumes, can_manage_db_cafe, open_to_contact, profile_completed, major, grad_term, initiation_term"
        )
        .order("is_admin", { ascending: false })
        .order("is_officer", { ascending: false })
        .order("full_name", { ascending: true }),
      supabase
        .from("electee_requests")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("member_awards")
        .select("id, profile_id, title, term, description")
        .order("created_at", { ascending: false }),
      supabase
        .from("member_officer_history")
        .select("id, profile_id, role_title, term, notes")
        .order("created_at", { ascending: false }),
      supabase
        .from("electee_invitations")
        .select("*")
        .order("invited_at", { ascending: false }),
    ]);

    profiles = (profileRows ?? []) as UserProfile[];
    electeeRequests = (requestRows ?? []) as ElecteeRequestRow[];
    memberAwards = (awardRows ?? []) as AdminAwardRow[];
    memberOfficerHistory = (historyRows ?? []) as AdminOfficerHistoryRow[];

    if (invitationError) {
      const msg = (invitationError.message ?? "").toLowerCase();
      if (
        invitationError.code === "42P01" ||
        invitationError.code === "PGRST205" ||
        (msg.includes("electee_invitations") &&
          (msg.includes("does not exist") || msg.includes("schema cache")))
      ) {
        invitationsTableReady = false;
      }
    } else {
      electeeInvitations = (invitationRows ?? []) as ElecteeInvitationRow[];
    }
  }

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10 space-y-2">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Admin Console · Members & Roles
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Members, CSV Import & Permissions
          </h1>
          <p className="max-w-2xl text-sm text-slate-200">
            Manage two-layer membership statuses, stackable Officer/Advisor/Admin
            positions, granular permission flags, electee approvals, and bulk CSV
            roster imports.
          </p>
        </div>
      </section>

      <AdminSubnav activePath="/admin/members" />

      <div className="mx-auto w-full max-w-[1680px] px-4 py-10 sm:px-6 lg:px-10">
        <MembersConsole
          profiles={profiles}
          electeeRequests={electeeRequests}
          semesters={semesters}
          invitations={electeeInvitations}
          invitationsTableReady={invitationsTableReady}
          canEditMembers={canManageMembers(profile)}
          canEditAdminFlags={canManageAdminFlags(profile)}
        />
      </div>

      <HairlineSection
        eyebrow="Profile Recognition"
        eyebrowTone="gold"
        title="Member Awards & Officer History"
      >
        <MemberRecognitionManager
          profiles={profiles}
          awards={memberAwards}
          officerHistory={memberOfficerHistory}
          canEdit={canManageMembers(profile)}
        />
      </HairlineSection>
    </div>
  );
}
