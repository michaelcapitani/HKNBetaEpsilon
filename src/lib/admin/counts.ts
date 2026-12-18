import { cache } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  canCreateEvents,
  canManageElections,
  canManageMembers,
  canManageProgress,
  type UserProfile,
} from "@/lib/auth/policy";
import type { AdminBadgeCounts } from "@/components/admin/admin-sidebar";

export interface AdminSummaryCounts {
  activeSemesterName: string | null;
  badges: AdminBadgeCounts;
}

const ZERO_COUNTS: AdminSummaryCounts = {
  activeSemesterName: null,
  badges: {
    pendingElecteeRequests: 0,
    pendingSubmissions: 0,
    pendingAttendance: 0,
    openVotes: 0,
    pendingReimbursements: 0,
    openFeedback: 0,
  },
};

/**
 * Per-request deduplicated admin summary query (`React.cache`) shared across
 * `admin/layout.tsx` and `admin/page.tsx` so the badge/status queries run once.
 */
export const getAdminSummaryCounts = cache(
  async (profile: UserProfile): Promise<AdminSummaryCounts> => {
    const supabase = await createServerSupabaseClient();
    if (!supabase) return ZERO_COUNTS;

    const isAdminOrOfficer = Boolean(profile.is_admin || profile.is_officer);

    const [
      semRes,
      reqRes,
      subRes,
      attRes,
      elecRes,
      pollRes,
      reimbRes,
      feedbackRes,
    ] = await Promise.all([
      supabase
        .from("semesters")
        .select("name")
        .eq("is_active", true)
        .maybeSingle(),
      canManageMembers(profile)
        ? supabase
            .from("electee_requests")
            .select("id", { count: "exact", head: true })
            .eq("status", "pending")
        : Promise.resolve({ count: 0, error: null }),
      canManageProgress(profile)
        ? supabase
            .from("requirement_submissions")
            .select("id", { count: "exact", head: true })
            .eq("status", "pending")
        : Promise.resolve({ count: 0, error: null }),
      canCreateEvents(profile)
        ? supabase
            .from("event_registrations")
            .select("id", { count: "exact", head: true })
            .eq("attendance_status", "pending")
            .eq("rsvp_status", "registered")
        : Promise.resolve({ count: 0, error: null }),
      canManageElections(profile)
        ? supabase
            .from("elections")
            .select("id", { count: "exact", head: true })
            .in("status", ["nominations_open", "voting_open"])
        : Promise.resolve({ count: 0, error: null }),
      canManageElections(profile)
        ? supabase
            .from("polls")
            .select("id", { count: "exact", head: true })
            .eq("status", "open")
        : Promise.resolve({ count: 0, error: null }),
      isAdminOrOfficer
        ? supabase
            .from("reimbursement_requests")
            .select("id", { count: "exact", head: true })
            .in("status", ["submitted", "approved"])
        : Promise.resolve({ count: 0, error: null }),
      isAdminOrOfficer
        ? supabase
            .from("site_feedback")
            .select("id", { count: "exact", head: true })
            .eq("status", "open")
        : Promise.resolve({ count: 0, error: null }),
    ]);

    if (semRes.error) console.error("[admin/counts] semesters error:", semRes.error);
    if (reqRes.error) console.error("[admin/counts] electee_requests error:", reqRes.error);
    if (subRes.error) console.error("[admin/counts] requirement_submissions error:", subRes.error);
    if (attRes.error) console.error("[admin/counts] event_registrations error:", attRes.error);
    if (elecRes.error) console.error("[admin/counts] elections error:", elecRes.error);
    if (pollRes.error) console.error("[admin/counts] polls error:", pollRes.error);
    if (reimbRes.error) console.error("[admin/counts] reimbursement_requests error:", reimbRes.error);
    if (feedbackRes.error) console.error("[admin/counts] site_feedback error:", feedbackRes.error);

    return {
      activeSemesterName:
        semRes.error ? null : ((semRes.data?.name as string | undefined) ?? null),
      badges: {
        pendingElecteeRequests: reqRes.error ? 0 : (reqRes.count ?? 0),
        pendingSubmissions: subRes.error ? 0 : (subRes.count ?? 0),
        pendingAttendance: attRes.error ? 0 : (attRes.count ?? 0),
        openVotes:
          (elecRes.error ? 0 : (elecRes.count ?? 0)) +
          (pollRes.error ? 0 : (pollRes.count ?? 0)),
        pendingReimbursements: reimbRes.error ? 0 : (reimbRes.count ?? 0),
        openFeedback: feedbackRes.error ? 0 : (feedbackRes.count ?? 0),
      },
    };
  }
);
