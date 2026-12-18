"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canManagePhotocomp, isHknMember } from "@/lib/auth/policy";
import {
  PHOTOCOMP_DEFAULT_MAX_PER_MEMBER,
  PHOTOCOMP_MAX_FILE_BYTES,
  type PhotocompModerationStatus,
  type PhotocompRoundStatus,
} from "@/lib/photocomp/types";

export interface PhotocompActionResult {
  ok: boolean;
  message: string;
}

function revalidatePhotocomp() {
  revalidatePath("/photocomp");
  revalidatePath("/admin/photocomp");
}

function sanitizeFileName(raw: string, fallback = "photo.jpg"): string {
  const base = raw
    .replace(/[\x00-\x1f\x7f]/g, "")
    .split(/[/\\]/)
    .pop() ?? "";
  const cleaned = base
    .replace(/\.\.+/g, "_")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^[._-]+/, "")
    .slice(0, 180);
  return cleaned || fallback;
}

export async function registerPhotocompSubmissionAction(payload: {
  round_id: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  caption: string;
  category: string;
}): Promise<PhotocompActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || !isHknMember(profile)) {
    return { ok: false, message: "HKN member sign-in required to submit photos." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase not configured." };

  const expectedPrefix = `${payload.round_id}/${profile.id}/`;
  if (!payload.storage_path.startsWith(expectedPrefix)) {
    return { ok: false, message: "Invalid upload storage path." };
  }

  const sizeBytes = Math.max(0, Math.floor(payload.file_size_bytes || 0));
  if (sizeBytes > PHOTOCOMP_MAX_FILE_BYTES) {
    return {
      ok: false,
      message: "Photo exceeds the 15 MB maximum file size limit.",
    };
  }

  const { data: round } = await supabase
    .from("photocomp_rounds")
    .select("id, status, max_photos_per_member")
    .eq("id", payload.round_id)
    .maybeSingle();

  if (!round || round.status !== "open") {
    return { ok: false, message: "This Photocomp round is not open for uploads." };
  }

  const maxAllowed =
    round.max_photos_per_member ?? PHOTOCOMP_DEFAULT_MAX_PER_MEMBER;
  const { count: existingCount } = await supabase
    .from("photocomp_submissions")
    .select("id", { count: "exact", head: true })
    .eq("round_id", payload.round_id)
    .eq("submitted_by", profile.id);

  if ((existingCount ?? 0) >= maxAllowed) {
    return {
      ok: false,
      message: `Upload limit reached (${maxAllowed} photos per member for this round).`,
    };
  }

  const { error } = await supabase.from("photocomp_submissions").insert({
    round_id: payload.round_id,
    submitted_by: profile.id,
    storage_path: payload.storage_path,
    file_name: sanitizeFileName(payload.file_name),
    mime_type: payload.mime_type || "image/jpeg",
    file_size_bytes: sizeBytes,
    caption: payload.caption.trim().slice(0, 500),
    category: payload.category.trim() || "General",
    moderation_status: "approved",
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidatePhotocomp();
  return { ok: true, message: "Photo uploaded." };
}

export async function deletePhotocompSubmissionAction(
  submissionId: string
): Promise<PhotocompActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, message: "Sign in required." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase not configured." };

  const { data: row, error: fetchError } = await supabase
    .from("photocomp_submissions")
    .select("id, submitted_by, storage_path")
    .eq("id", submissionId)
    .maybeSingle();

  if (fetchError || !row) {
    return { ok: false, message: "Photo submission not found." };
  }

  const isOwner = row.submitted_by === profile.id;
  if (!isOwner && !canManagePhotocomp(profile)) {
    return { ok: false, message: "Not authorized to delete this photo." };
  }

  const { error: delError } = await supabase
    .from("photocomp_submissions")
    .delete()
    .eq("id", submissionId);

  if (delError) {
    return { ok: false, message: delError.message };
  }

  if (row.storage_path) {
    await supabase.storage.from("photocomp").remove([String(row.storage_path)]);
  }

  revalidatePhotocomp();
  return { ok: true, message: "Photo deleted." };
}

export async function createPhotocompRoundAction(payload: {
  title: string;
  description: string;
  semester_id: string | null;
  status: PhotocompRoundStatus;
}): Promise<PhotocompActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || !canManagePhotocomp(profile)) {
    return {
      ok: false,
      message: "Officer, Admin, or Content Editor permission required.",
    };
  }

  const title = payload.title.trim();
  if (!title) return { ok: false, message: "Round title is required." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase not configured." };

  const { error } = await supabase.from("photocomp_rounds").insert({
    title,
    description: payload.description.trim(),
    semester_id: payload.semester_id || null,
    status: payload.status,
    created_by: profile.id,
  });

  if (error) return { ok: false, message: error.message };
  revalidatePhotocomp();
  return { ok: true, message: `Created Photocomp round "${title}".` };
}

export async function updatePhotocompRoundStatusAction(
  roundId: string,
  status: PhotocompRoundStatus
): Promise<PhotocompActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || !canManagePhotocomp(profile)) {
    return { ok: false, message: "Officer or Admin permission required." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase not configured." };

  const { error } = await supabase
    .from("photocomp_rounds")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", roundId);

  if (error) return { ok: false, message: error.message };
  revalidatePhotocomp();
  return { ok: true, message: `Round status updated to ${status}.` };
}

export async function moderatePhotocompSubmissionAction(payload: {
  submissionId: string;
  moderation_status?: PhotocompModerationStatus;
  is_winner?: boolean;
  winner_label?: string;
}): Promise<PhotocompActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || !canManagePhotocomp(profile)) {
    return { ok: false, message: "Officer or Admin permission required." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Supabase not configured." };

  const updates: Record<string, unknown> = {
    moderated_by: profile.id,
    moderated_at: new Date().toISOString(),
  };
  if (payload.moderation_status !== undefined) {
    updates.moderation_status = payload.moderation_status;
  }
  if (payload.is_winner !== undefined) {
    updates.is_winner = payload.is_winner;
  }
  if (payload.winner_label !== undefined) {
    updates.winner_label = payload.winner_label.trim().slice(0, 80);
  }

  const { error } = await supabase
    .from("photocomp_submissions")
    .update(updates)
    .eq("id", payload.submissionId);

  if (error) return { ok: false, message: error.message };
  revalidatePhotocomp();
  return { ok: true, message: "Submission updated." };
}
