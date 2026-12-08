import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import type {
  PhotocompModerationStatus,
  PhotocompRoundRow,
  PhotocompRoundStatus,
  PhotocompSubmissionRow,
} from "./types";

export async function getPhotocompRounds(
  includeDrafts = false
): Promise<PhotocompRoundRow[]> {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) return [];

    let query = supabase
      .from("photocomp_rounds")
      .select(
        "id, semester_id, title, description, status, max_photos_per_member, opens_at, closes_at, created_at"
      )
      .order("created_at", { ascending: false });

    if (!includeDrafts) {
      query = query.neq("status", "draft");
    }

    const { data, error } = await query;
    if (error || !data) return [];

    return (data as Record<string, unknown>[]).map((r) => ({
      id: String(r.id),
      semester_id: r.semester_id ? String(r.semester_id) : null,
      title: String(r.title ?? ""),
      description: String(r.description ?? ""),
      status: String(r.status ?? "open") as PhotocompRoundStatus,
      max_photos_per_member:
        r.max_photos_per_member === null ||
        r.max_photos_per_member === undefined
          ? null
          : Number(r.max_photos_per_member),
      opens_at: r.opens_at ? String(r.opens_at) : null,
      closes_at: r.closes_at ? String(r.closes_at) : null,
      created_at: String(r.created_at ?? ""),
    }));
  } catch {
    return [];
  }
}

export async function getPhotocompSubmissions(
  roundId: string,
  includeHidden = false
): Promise<PhotocompSubmissionRow[]> {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase || !roundId) return [];

    let query = supabase
      .from("photocomp_submissions")
      .select(
        "id, round_id, submitted_by, storage_path, file_name, mime_type, file_size_bytes, caption, category, moderation_status, is_winner, winner_label, created_at, submitter:profiles!photocomp_submissions_submitted_by_fkey(full_name, uniqname)"
      )
      .eq("round_id", roundId)
      .order("is_winner", { ascending: false })
      .order("created_at", { ascending: false });

    if (!includeHidden) {
      query = query.eq("moderation_status", "approved");
    }

    const { data, error } = await query;
    if (error || !data || data.length === 0) return [];

    const rows = data as Record<string, unknown>[];
    const paths = rows.map((r) => String(r.storage_path));

    // Generate short-lived signed URLs for the private photocomp bucket
    const storageClient = createServiceRoleClient() ?? supabase;
    const signedUrlMap = new Map<string, string>();
    const { data: signedList } = await storageClient.storage
      .from("photocomp")
      .createSignedUrls(paths, 60 * 60);

    if (Array.isArray(signedList)) {
      for (const entry of signedList) {
        if (entry.path && entry.signedUrl) {
          signedUrlMap.set(entry.path, entry.signedUrl);
        }
      }
    }

    return rows.map((r) => {
      const subRaw = Array.isArray(r.submitter) ? r.submitter[0] : r.submitter;
      const subObj = (subRaw ?? {}) as Record<string, unknown>;
      const storagePath = String(r.storage_path ?? "");
      return {
        id: String(r.id),
        round_id: String(r.round_id),
        submitted_by: String(r.submitted_by),
        storage_path: storagePath,
        file_name: String(r.file_name ?? "photo.jpg"),
        mime_type: String(r.mime_type ?? "image/jpeg"),
        file_size_bytes: Number(r.file_size_bytes ?? 0),
        caption: String(r.caption ?? ""),
        category: String(r.category ?? "General"),
        moderation_status: String(
          r.moderation_status ?? "approved"
        ) as PhotocompModerationStatus,
        is_winner: Boolean(r.is_winner),
        winner_label: String(r.winner_label ?? ""),
        created_at: String(r.created_at ?? ""),
        submitter_name: String(subObj.full_name ?? "HKN Member"),
        submitter_uniqname: subObj.uniqname ? String(subObj.uniqname) : null,
        signed_url: signedUrlMap.get(storagePath) ?? null,
      };
    });
  } catch {
    return [];
  }
}
