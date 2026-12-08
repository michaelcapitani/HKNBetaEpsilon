"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canManageNationals } from "@/lib/auth/policy";
import type { NationalsMilestoneKey } from "@/lib/nationals/types";

export interface NationalsActionResult {
  ok: boolean;
  message: string;
}

export async function markEventNationalsReportedAction(
  eventId: string,
  reported: boolean,
  notes = ""
): Promise<NationalsActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || !canManageNationals(profile)) {
    return {
      ok: false,
      message: "Officer, Advisor, or Admin permission required.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase not configured." };

  const { error } = await supabase
    .from("events")
    .update({
      nationals_reported_at: reported ? new Date().toISOString() : null,
      nationals_reported_by: reported ? profile.id : null,
      nationals_report_notes: notes.trim().slice(0, 500),
    })
    .eq("id", eventId);

  if (error) {
    return { ok: false, message: `Update failed: ${error.message}` };
  }

  revalidatePath("/admin/nationals");
  return {
    ok: true,
    message: reported
      ? "Marked as reported to IEEE-HKN Nationals."
      : "Unmarked Nationals report status.",
  };
}

export async function toggleNationalsMilestoneAction(
  semesterId: string,
  milestoneKey: NationalsMilestoneKey,
  completed: boolean,
  notes = ""
): Promise<NationalsActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || !canManageNationals(profile)) {
    return {
      ok: false,
      message: "Officer, Advisor, or Admin permission required.",
    };
  }

  if (!semesterId) {
    return { ok: false, message: "Select a semester first." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase not configured." };

  const { error } = await supabase.from("nationals_compliance_checks").upsert(
    {
      semester_id: semesterId,
      milestone_key: milestoneKey,
      completed_at: completed ? new Date().toISOString() : null,
      completed_by: completed ? profile.id : null,
      notes: notes.trim().slice(0, 500),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "semester_id,milestone_key" }
  );

  if (error) {
    return { ok: false, message: `Save failed: ${error.message}` };
  }

  revalidatePath("/admin/nationals");
  return {
    ok: true,
    message: completed
      ? "Milestone marked complete."
      : "Milestone marked incomplete.",
  };
}
