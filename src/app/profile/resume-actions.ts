"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { isHknMember } from "@/lib/auth/policy";
import type { SeekingType } from "@/lib/resumes/types";

export interface ResumeActionResult {
  ok: boolean;
  message: string;
}

const VALID_SEEKING: ReadonlySet<SeekingType> = new Set([
  "internship",
  "full_time",
  "coop",
  "research",
  "not_seeking",
]);

function parseFocusAreas(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .slice(0, 10);
}

export async function saveOwnResumeAction(
  formData: FormData
): Promise<ResumeActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || !profile.auth_user_id) {
    return { ok: false, message: "Sign in required." };
  }
  if (!isHknMember(profile)) {
    return { ok: false, message: "Only HKN members can upload to the Corporate Résumé Book." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };

  const seekingRaw = String(formData.get("seeking_type") ?? "internship") as SeekingType;
  const seekingType: SeekingType = VALID_SEEKING.has(seekingRaw)
    ? seekingRaw
    : "internship";
  const optedIn =
    formData.get("opted_in") === "on" || formData.get("opted_in") === "true";
  const focusAreas = parseFocusAreas(String(formData.get("focus_areas") ?? ""));
  const gpaDisplay = String(formData.get("gpa_display") ?? "").trim() || null;

  const file = formData.get("resume_pdf");
  const hasNewFile = file instanceof File && file.size > 0;

  const { data: existing } = await supabase
    .from("member_resumes")
    .select("storage_path, file_name, file_size_bytes")
    .eq("profile_id", profile.id)
    .maybeSingle();

  if (!hasNewFile && !existing) {
    return { ok: false, message: "Choose a PDF file to upload first." };
  }

  let storagePath = existing?.storage_path ?? "";
  let fileName = existing?.file_name ?? "resume.pdf";
  let fileSize = existing?.file_size_bytes ?? 0;

  if (hasNewFile && file instanceof File) {
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return { ok: false, message: "Only PDF files (.pdf) are accepted." };
    }
    if (file.size > 5 * 1024 * 1024) {
      return { ok: false, message: "PDF must be 5 MB or smaller." };
    }

    // Verify %PDF- magic bytes so non-PDF files renamed to .pdf are rejected
    const headerBytes = new Uint8Array(await file.slice(0, 5).arrayBuffer());
    const magic = String.fromCharCode(...headerBytes);
    if (magic !== "%PDF-") {
      return {
        ok: false,
        message: "File does not appear to be a valid PDF document.",
      };
    }

    storagePath = `${profile.auth_user_id}/resume.pdf`;
    fileName = file.name.slice(0, 120);
    fileSize = file.size;

    const { error: uploadError } = await supabase.storage
      .from("resumes")
      .upload(storagePath, file, {
        contentType: "application/pdf",
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, message: `PDF upload failed: ${uploadError.message}` };
    }
  }

  const { error: dbError } = await supabase.from("member_resumes").upsert(
    {
      profile_id: profile.id,
      storage_path: storagePath,
      file_name: fileName,
      file_size_bytes: fileSize,
      opted_in: optedIn,
      seeking_type: seekingType,
      focus_areas: focusAreas,
      gpa_display: gpaDisplay,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "profile_id" }
  );

  if (dbError) {
    return { ok: false, message: `Could not save resume metadata: ${dbError.message}` };
  }

  revalidatePath("/profile");
  revalidatePath("/admin/resumes");
  return {
    ok: true,
    message: optedIn
      ? "Resume saved and included in the Corporate Resume Book."
      : "Resume saved privately (not shared with recruiters).",
  };
}

export async function deleteOwnResumeAction(): Promise<ResumeActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, message: "Sign in required." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };

  const { data: existing } = await supabase
    .from("member_resumes")
    .select("storage_path")
    .eq("profile_id", profile.id)
    .maybeSingle();

  if (existing?.storage_path) {
    await supabase.storage.from("resumes").remove([existing.storage_path]);
  }

  const { error } = await supabase
    .from("member_resumes")
    .delete()
    .eq("profile_id", profile.id);

  if (error) {
    return { ok: false, message: `Delete failed: ${error.message}` };
  }

  revalidatePath("/profile");
  revalidatePath("/admin/resumes");
  return { ok: true, message: "Resume removed from private storage." };
}
