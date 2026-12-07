"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { isHknMember } from "@/lib/auth/policy";

export interface RequirementSubmissionActionResult {
  ok: boolean;
  message: string;
}

const MAX_PDF_BYTES = 4 * 1024 * 1024; // 4 MB (within Vercel 4.5 MB Server Action limit)
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function uploadRequirementSubmissionAction(
  formData: FormData
): Promise<RequirementSubmissionActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || !profile.auth_user_id) {
    return { ok: false, message: "Sign in required." };
  }
  if (!isHknMember(profile)) {
    return {
      ok: false,
      message: "Only HKN Electees and Members can upload requirement PDFs.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };

  const semesterId = String(formData.get("semester_id") ?? "").trim();
  const categoryId = String(formData.get("requirement_category_id") ?? "").trim();
  const file = formData.get("submission_pdf");

  if (!UUID_REGEX.test(semesterId) || !UUID_REGEX.test(categoryId)) {
    return { ok: false, message: "Invalid semester or requirement category." };
  }

  const { data: categoryRow } = await supabase
    .from("requirement_categories")
    .select("id, requires_pdf_upload")
    .eq("id", categoryId)
    .eq("semester_id", semesterId)
    .maybeSingle();

  if (!categoryRow || !categoryRow.requires_pdf_upload) {
    return {
      ok: false,
      message: "This requirement does not accept PDF uploads.",
    };
  }

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "Please select a PDF file to upload." };
  }

  if (
    file.type !== "application/pdf" &&
    !file.name.toLowerCase().endsWith(".pdf")
  ) {
    return { ok: false, message: "Only PDF files (.pdf) are accepted." };
  }

  if (file.size > MAX_PDF_BYTES) {
    return { ok: false, message: "PDF must be 4 MB or smaller." };
  }

  // Verify %PDF- magic bytes
  const headerBytes = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  const magic = String.fromCharCode(...headerBytes);
  if (magic !== "%PDF-") {
    return {
      ok: false,
      message: "File does not appear to be a valid PDF document.",
    };
  }

  const storagePath = `${profile.auth_user_id}/${semesterId}/${categoryId}.pdf`;
  const fileName = file.name.slice(0, 140);

  const { error: uploadError } = await supabase.storage
    .from("requirement_submissions")
    .upload(storagePath, file, {
      contentType: "application/pdf",
      upsert: true,
    });

  if (uploadError) {
    return { ok: false, message: `PDF upload failed: ${uploadError.message}` };
  }

  const now = new Date().toISOString();
  const { error: dbError } = await supabase
    .from("requirement_submissions")
    .upsert(
      {
        semester_id: semesterId,
        requirement_category_id: categoryId,
        profile_id: profile.id,
        storage_path: storagePath,
        file_name: fileName,
        file_size_bytes: file.size,
        updated_at: now,
      },
      { onConflict: "semester_id,requirement_category_id,profile_id" }
    );

  if (dbError) {
    return {
      ok: false,
      message: `Could not record PDF submission: ${dbError.message}`,
    };
  }

  revalidatePath("/progress");
  revalidatePath("/admin/progress");
  return {
    ok: true,
    message: `Uploaded "${fileName}". An officer will review and verify it.`,
  };
}

export async function deleteRequirementSubmissionAction(
  semesterId: string,
  categoryId: string
): Promise<RequirementSubmissionActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, message: "Sign in required." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };

  const { data: existing } = await supabase
    .from("requirement_submissions")
    .select("storage_path")
    .eq("semester_id", semesterId)
    .eq("requirement_category_id", categoryId)
    .eq("profile_id", profile.id)
    .maybeSingle();

  if (existing?.storage_path) {
    await supabase.storage
      .from("requirement_submissions")
      .remove([existing.storage_path]);
  }

  const { error } = await supabase
    .from("requirement_submissions")
    .delete()
    .eq("semester_id", semesterId)
    .eq("requirement_category_id", categoryId)
    .eq("profile_id", profile.id);

  if (error) {
    return { ok: false, message: `Delete failed: ${error.message}` };
  }

  revalidatePath("/progress");
  revalidatePath("/admin/progress");
  return { ok: true, message: "Uploaded PDF removed." };
}
