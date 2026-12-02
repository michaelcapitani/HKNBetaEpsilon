"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canManageResumes } from "@/lib/auth/policy";

export interface AdminResumeActionResult {
  ok: boolean;
  message: string;
}

export async function createRecruiterLinkAction(
  formData: FormData
): Promise<AdminResumeActionResult> {
  const caller = await getCurrentProfile();
  if (!caller || !canManageResumes(caller)) {
    return { ok: false, message: "Resume book management permission required." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };

  const companyName = String(formData.get("company_name") ?? "").trim();
  const label = String(formData.get("label") ?? "").trim() || null;
  const days = Math.max(1, Math.min(365, Number(formData.get("expires_days") ?? 30)));
  const rawMajors = String(formData.get("filter_majors") ?? "");
  const filterMajors = rawMajors
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);

  if (!companyName) {
    return { ok: false, message: "Company name is required." };
  }

  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

  const { error } = await supabase.from("recruiter_share_links").insert({
    company_name: companyName,
    label,
    created_by: caller.id,
    expires_at: expiresAt,
    filter_majors: filterMajors,
  });

  if (error) {
    return { ok: false, message: `Could not create link: ${error.message}` };
  }

  revalidatePath("/admin/resumes");
  return {
    ok: true,
    message: `Created ${days}-day recruiter share link for ${companyName}.`,
  };
}

export async function revokeRecruiterLinkAction(
  linkId: string
): Promise<AdminResumeActionResult> {
  const caller = await getCurrentProfile();
  if (!caller || !canManageResumes(caller)) {
    return { ok: false, message: "Resume book management permission required." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };

  const { error } = await supabase
    .from("recruiter_share_links")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", linkId);

  if (error) {
    return { ok: false, message: `Revoke failed: ${error.message}` };
  }

  revalidatePath("/admin/resumes");
  return { ok: true, message: "Recruiter share link revoked immediately." };
}
