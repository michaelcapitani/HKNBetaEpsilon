import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { canManagePhotocomp } from "@/lib/auth/policy";
import { buildZipArchive, type ZipFileEntry } from "@/lib/resumes/zip";

export const dynamic = "force-dynamic";

function sanitizeZipFileName(raw: string, fallback = "photo.jpg"): string {
  const base = raw
    .replace(/[\x00-\x1f\x7f]/g, "")
    .split(/[/\\]/)
    .pop() ?? "";
  const cleaned = base
    .replace(/\.\.+/g, "_")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^[._-]+/, "")
    .slice(0, 120);
  return cleaned || fallback;
}

export async function GET(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile || !canManagePhotocomp(profile)) {
    return NextResponse.json(
      { error: "Officer, Admin, or Content Editor permission required." },
      { status: 403 }
    );
  }

  const roundId = request.nextUrl.searchParams.get("roundId")?.trim();
  if (!roundId) {
    return NextResponse.json(
      { error: "Missing roundId query parameter." },
      { status: 400 }
    );
  }

  const supabase = await createServerSupabaseClient();
  const storageClient = createServiceRoleClient() ?? supabase;
  if (!supabase || !storageClient) {
    return NextResponse.json(
      { error: "Supabase not configured." },
      { status: 500 }
    );
  }

  const { data: round } = await supabase
    .from("photocomp_rounds")
    .select("id, title")
    .eq("id", roundId)
    .maybeSingle();

  if (!round) {
    return NextResponse.json(
      { error: "Photocomp round not found." },
      { status: 404 }
    );
  }

  const includeHidden =
    request.nextUrl.searchParams.get("includeHidden") === "true";

  let query = supabase
    .from("photocomp_submissions")
    .select(
      "storage_path, file_name, category, is_winner, submitter:profiles!photocomp_submissions_submitted_by_fkey(uniqname, full_name)"
    )
    .eq("round_id", roundId)
    .order("created_at", { ascending: true });

  if (!includeHidden) {
    query = query.eq("moderation_status", "approved");
  }

  const { data: rows, error } = await query;
  if (error || !rows || rows.length === 0) {
    return NextResponse.json(
      { error: "No photos available to export for this round." },
      { status: 404 }
    );
  }

  const MAX_ZIP_BYTES = 150 * 1024 * 1024; // 150 MB safety ceiling per archive
  let runningBytes = 0;
  const entries: ZipFileEntry[] = [];
  for (const row of rows as Record<string, unknown>[]) {
    const path = String(row.storage_path ?? "");
    if (!path) continue;
    const { data: blob } = await storageClient.storage
      .from("photocomp")
      .download(path);
    if (!blob) continue;

    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (runningBytes + bytes.length > MAX_ZIP_BYTES) {
      break;
    }
    runningBytes += bytes.length;
    const subRaw = Array.isArray(row.submitter)
      ? row.submitter[0]
      : row.submitter;
    const subObj = (subRaw ?? {}) as Record<string, unknown>;
    const who = String(subObj.uniqname || subObj.full_name || "member")
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .slice(0, 32);
    const cat = String(row.category || "General")
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .slice(0, 24);
    const prefix = row.is_winner ? "WINNER_" : "";
    const fileName = sanitizeZipFileName(String(row.file_name || "photo.jpg"));

    entries.push({
      name: `${prefix}${cat}_${who}_${fileName}`,
      data: bytes,
    });
  }

  if (entries.length === 0) {
    return NextResponse.json(
      { error: "Could not download photo files from storage." },
      { status: 500 }
    );
  }

  const zipBytes = buildZipArchive(entries);
  const slug =
    String(round.title || "photocomp")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "photocomp";

  return new NextResponse(Buffer.from(zipBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${slug}-photos.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
