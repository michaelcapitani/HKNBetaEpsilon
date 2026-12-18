"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";

const ALLOWED_STATUSES = new Set(["open", "reviewed", "resolved", "dismissed"]);

export async function updateFeedbackStatusAction(formData: FormData): Promise<void> {
  const profile = await getCurrentProfile();
  if (!profile || (!profile.is_admin && !profile.is_officer)) {
    return;
  }

  const id = String(formData.get("id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  if (!id || !ALLOWED_STATUSES.has(status)) {
    return;
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return;

  await supabase.from("site_feedback").update({ status }).eq("id", id);
  revalidatePath("/admin/feedback");
}
