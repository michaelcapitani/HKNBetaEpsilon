"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";

const ALLOWED_STATUSES = new Set(["open", "reviewed", "resolved", "dismissed"]);

export interface FeedbackActionResult {
  ok: boolean;
  error?: string;
}

export async function updateFeedbackStatusAction(
  formData: FormData
): Promise<FeedbackActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || (!profile.is_admin && !profile.is_officer)) {
    return { ok: false, error: "Officer or admin permissions are required." };
  }

  const id = String(formData.get("id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  if (!id || !ALLOWED_STATUSES.has(status)) {
    return { ok: false, error: "Invalid feedback item or status value." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Database connection is unavailable." };
  }

  const { error } = await supabase
    .from("site_feedback")
    .update({ status })
    .eq("id", id);

  if (error) {
    console.error("[admin/feedback] update status error:", error);
    return { ok: false, error: `Failed to update status: ${error.message}` };
  }

  revalidatePath("/admin/feedback");
  return { ok: true };
}
