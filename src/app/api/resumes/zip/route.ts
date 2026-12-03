import { NextResponse } from "next/server";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { canManageResumes } from "@/lib/auth/policy";
import { buildZipArchive, type ZipFileEntry } from "@/lib/resumes/zip";
import type { RecruiterResumeEntry } from "@/lib/resumes/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token")?.trim();
  const majorFilter = searchParams.get("major")?.trim() ?? "";
  const seekingFilter = searchParams.get("seeking")?.trim() ?? "";

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  let targets: Array<{ full_name: string; storage_path: string }> = [];
  let storageClient: typeof supabase | ReturnType<typeof createServiceRoleClient> =
    supabase;

  if (token) {
    const { data } = await supabase.rpc("get_recruiter_resume_book", {
      p_token: token,
    });
    const rows = ((data ?? []) as RecruiterResumeEntry[]).filter((r) => {
      if (majorFilter && majorFilter !== "all" && r.major !== majorFilter) {
        return false;
      }
      if (
        seekingFilter &&
        seekingFilter !== "all" &&
        r.seeking_type !== seekingFilter
      ) {
        return false;
      }
      return true;
    });

    const adminClient = createServiceRoleClient();
    if (!adminClient) {
      return NextResponse.json(
        {
          error:
            "Server SUPABASE_SERVICE_ROLE_KEY is required for recruiter ZIP downloads.",
        },
        { status: 503 }
      );
    }

    storageClient = adminClient;
    targets = rows.map((r) => ({
      full_name: r.full_name,
      storage_path: r.storage_path,
    }));
  } else {
    const caller = await getCurrentProfile();
    if (!caller || !canManageResumes(caller)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { data } = await supabase
      .from("member_resumes")
      .select(
        "storage_path, seeking_type, opted_in, profile:profiles!member_resumes_profile_id_fkey(full_name, email, major)"
      )
      .eq("opted_in", true);

    const rows = (data ?? []) as unknown as Array<{
      storage_path: string;
      seeking_type: string;
      profile:
        | { full_name: string; email: string; major: string | null }
        | Array<{ full_name: string; email: string; major: string | null }>;
    }>;

    targets = rows
      .map((row) => {
        const prof = Array.isArray(row.profile) ? row.profile[0] : row.profile;
        return {
          full_name: prof?.full_name || prof?.email || "Member",
          major: prof?.major ?? null,
          seeking_type: row.seeking_type,
          storage_path: row.storage_path,
        };
      })
      .filter((r) => {
        if (majorFilter && majorFilter !== "all" && r.major !== majorFilter) {
          return false;
        }
        if (
          seekingFilter &&
          seekingFilter !== "all" &&
          r.seeking_type !== seekingFilter
        ) {
          return false;
        }
        return true;
      });
  }

  if (targets.length === 0) {
    return NextResponse.json(
      { error: "No opted-in resumes match the current filters." },
      { status: 404 }
    );
  }

  const MAX_FILES = 100;
  const MAX_TOTAL_BYTES = 50 * 1024 * 1024;
  let totalBytes = 0;
  const zipEntries: ZipFileEntry[] = [];
  for (const item of targets.slice(0, MAX_FILES)) {
    const { data: blob } = await storageClient!.storage
      .from("resumes")
      .download(item.storage_path);
    if (!blob) continue;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (totalBytes + bytes.length > MAX_TOTAL_BYTES) break;
    totalBytes += bytes.length;
    zipEntries.push({
      name: `${item.full_name.replace(/[^a-z0-9]+/gi, "_")}_Resume.pdf`,
      data: bytes,
    });
  }

  if (zipEntries.length === 0) {
    return NextResponse.json(
      { error: "Could not read resume files from storage." },
      { status: 500 }
    );
  }

  const archive = buildZipArchive(zipEntries);
  return new NextResponse(Buffer.from(archive), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="HKN-Beta-Epsilon-Resumes.zip"',
      "Cache-Control": "no-store",
    },
  });
}
