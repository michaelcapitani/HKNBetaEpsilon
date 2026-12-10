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
  },
};

/**
 * Per-request deduplicated admin summary query (`React.cache`) shared across
 * `admin/layout.tsx` and `admin/page.tsx` so the 6 badge/status queries run once.
 */
export const getAdminSummaryCounts = cache(
  async (profile: UserProfile): Promise<AdminSummaryCounts> => {
    const supabase = await createServerSupabaseClient();
    if (!supabase) return ZERO_COUNTS;

    const [semRes, reqRes, subRes, attRes, elecRes, pollRes] =
      await Promise.all([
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
          : Promise.resolve({ count: 0 }),
        canManageProgress(profile)
          ? supabase
              .from("requirement_submissions")
              .select("id", { count: "exact", head: true })
              .eq("status", "pending")
          : Promise.resolve({ count: 0 }),
        canCreateEvents(profile)
          ? supabase
              .from("event_registrations")
              .select("id", { count: "exact", head: true })
              .eq("attendance_status", "pending")
              .eq("rsvp_status", "registered")
          : Promise.resolve({ count: 0 }),
        canManageElections(profile)
          ? supabase
              .from("elections")
              .select("id", { count: "exact", head: true })
              .in("status", ["nominations_open", "voting_open"])
          : Promise.resolve({ count: 0 }),
        canManageElections(profile)
          ? supabase
              .from("polls")
              .select("id", { count: "exact", head: true })
              .eq("status", "open")
          : Promise.resolve({ count: 0 }),
      ]);

    return {
      activeSemesterName: (semRes.data?.name as string | undefined) ?? null,
      badges: {
        pendingElecteeRequests: reqRes.count ?? 0,
        pendingSubmissions: subRes.count ?? 0,
        pendingAttendance: attRes.count ?? 0,
        openVotes: (elecRes.count ?? 0) + (pollRes.count ?? 0),
      },
    };
  }
);
