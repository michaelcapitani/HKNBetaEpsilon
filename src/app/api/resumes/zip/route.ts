import { NextResponse } from "next/server";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { canManageResumes } from "@/lib/auth/policy";
import { buildZipArchive, type ZipFileEntry } from "@/lib/resumes/zip";
import type { RecruiterResumeEntry } from "@/lib/resumes/types";

export const dynamic = "force-dynamic";

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 10;
const RATE_LIMIT_MAX_KEYS = 1000;
const rateLimitBuckets = new Map<string, number[]>();

function isRecruiterRateLimited(key: string): boolean {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const recent = (rateLimitBuckets.get(key) ?? []).filter((ts) => ts > cutoff);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitBuckets.set(key, recent);
    return true;
  }
  recent.push(now);
  rateLimitBuckets.set(key, recent);
  if (rateLimitBuckets.size > RATE_LIMIT_MAX_KEYS) {
    for (const [k, list] of rateLimitBuckets.entries()) {
      const fresh = list.filter((ts) => ts > cutoff);
      if (fresh.length === 0) rateLimitBuckets.delete(k);
      else rateLimitBuckets.set(k, fresh);
      if (rateLimitBuckets.size <= RATE_LIMIT_MAX_KEYS / 2) break;
    }
  }
  return false;
}

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "unknown";
}

async function logRecruiterZipEvent(
  adminClient: NonNullable<ReturnType<typeof createServiceRoleClient>>,
  token: string
): Promise<void> {
  try {
    const { data: linkRow } = await adminClient
      .from("recruiter_share_links")
      .select("id")
      .eq("token", token)
      .maybeSingle();
    if (!linkRow?.id) return;
    await adminClient.from("recruiter_link_events").insert({
      link_id: linkRow.id,
      event_type: "download_zip",
      profile_id: null,
    });
  } catch {
    // Best-effort analytics hook; ignore if migration is not yet applied.
  }
}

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
    const rateKey = `${token}:${getClientIp(request)}`;
    if (isRecruiterRateLimited(rateKey)) {
      return NextResponse.json(
        { error: "Too many download requests. Please wait a few minutes and try again." },
        { status: 429 }
      );
    }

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
  const BATCH_SIZE = 8;
  let totalBytes = 0;
  const zipEntries: ZipFileEntry[] = [];
  const usedNames = new Map<string, number>();
  const limitedTargets = targets.slice(0, MAX_FILES);

  for (let i = 0; i < limitedTargets.length; i += BATCH_SIZE) {
    if (totalBytes >= MAX_TOTAL_BYTES) break;
    const batch = limitedTargets.slice(i, i + BATCH_SIZE);
    const downloaded = await Promise.all(
      batch.map(async (item) => {
        const { data: blob } = await storageClient!.storage
          .from("resumes")
          .download(item.storage_path);
        if (!blob) return null;
        const bytes = new Uint8Array(await blob.arrayBuffer());
        return { item, bytes };
      })
    );

    for (const entry of downloaded) {
      if (!entry) continue;
      if (totalBytes + entry.bytes.length > MAX_TOTAL_BYTES) break;
      totalBytes += entry.bytes.length;

      const baseSlug =
        entry.item.full_name.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") ||
        "Member";
      const prevCount = usedNames.get(baseSlug) ?? 0;
      usedNames.set(baseSlug, prevCount + 1);
      const uniqueName =
        prevCount === 0
          ? `${baseSlug}_Resume.pdf`
          : `${baseSlug}_${prevCount + 1}_Resume.pdf`;

      zipEntries.push({
        name: uniqueName,
        data: entry.bytes,
      });
    }
  }

  if (zipEntries.length === 0) {
    return NextResponse.json(
      { error: "Could not read resume files from storage." },
      { status: 500 }
    );
  }

  if (token && storageClient) {
    await logRecruiterZipEvent(storageClient, token);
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
