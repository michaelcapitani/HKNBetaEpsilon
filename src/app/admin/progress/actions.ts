"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canManageProgress } from "@/lib/auth/policy";

export interface ProgressActionResult {
  ok: boolean;
  message: string;
}

export async function toggleManualCheckAction(
  semesterId: string,
  categoryId: string,
  profileId: string,
  completed: boolean
): Promise<ProgressActionResult> {
  const caller = await getCurrentProfile();
  if (!caller || !canManageProgress(caller)) {
    return {
      ok: false,
      message: "Progress management permission required.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };

  const { error } = await supabase.from("manual_requirement_checks").upsert(
    {
      semester_id: semesterId,
      requirement_category_id: categoryId,
      profile_id: profileId,
      completed,
      completed_by: caller.id,
      completed_at: new Date().toISOString(),
    },
    { onConflict: "semester_id,requirement_category_id,profile_id" }
  );

  if (error) {
    return { ok: false, message: `Checklist update failed: ${error.message}` };
  }

  revalidatePath("/admin/progress");
  revalidatePath("/progress");
  return {
    ok: true,
    message: completed
      ? "Checklist item marked verified."
      : "Checklist item reset to incomplete.",
  };
}

export async function awardAdhocCreditAction(
  formData: FormData
): Promise<ProgressActionResult> {
  const caller = await getCurrentProfile();
  if (!caller || !canManageProgress(caller)) {
    return {
      ok: false,
      message: "Progress management permission required.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };

  const semesterId = String(formData.get("semester_id") ?? "").trim();
  const categoryId = String(formData.get("requirement_category_id") ?? "").trim();
  const profileId = String(formData.get("profile_id") ?? "").trim();
  const credits = Number(formData.get("credits") ?? 0);
  const reason = String(formData.get("reason") ?? "").trim();

  if (!semesterId || !categoryId || !profileId || !reason || Number.isNaN(credits)) {
    return {
      ok: false,
      message: "Select a member, category, numeric credits, and reason.",
    };
  }

  const { error } = await supabase.from("adhoc_credits").insert({
    semester_id: semesterId,
    requirement_category_id: categoryId,
    profile_id: profileId,
    credits,
    reason,
    awarded_by: caller.id,
  });

  if (error) {
    return { ok: false, message: `Could not award credit: ${error.message}` };
  }

  revalidatePath("/admin/progress");
  revalidatePath("/progress");
  return {
    ok: true,
    message: `Awarded ${credits} ad-hoc credit(s).`,
  };
}

export async function bulkPromoteCompletedElecteesAction(
  profileIds: string[],
  semesterName: string
): Promise<ProgressActionResult> {
  const caller = await getCurrentProfile();
  if (!caller || !canManageProgress(caller)) {
    return {
      ok: false,
      message: "Progress & member management permission required.",
    };
  }

  const cleanIds = Array.from(new Set(profileIds.map((id) => id.trim()).filter(Boolean)));
  if (cleanIds.length === 0) {
    return { ok: false, message: "No completed electees selected to promote." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };

  const { error } = await supabase
    .from("profiles")
    .update({
      membership_status: "active_member",
      initiation_term: semesterName || null,
    })
    .in("id", cleanIds)
    .eq("membership_status", "electee");

  if (error) {
    return {
      ok: false,
      message: `Bulk promotion failed: ${error.message}`,
    };
  }

  revalidatePath("/admin/progress");
  revalidatePath("/admin/members");
  revalidatePath("/members");
  revalidatePath("/progress");
  revalidatePath("/profile");
  return {
    ok: true,
    message: `Promoted ${cleanIds.length} completed electee${cleanIds.length === 1 ? "" : "s"} to Active Member.`,
  };
}
