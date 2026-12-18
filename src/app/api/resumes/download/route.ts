import { NextResponse } from "next/server";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { canManageResumes } from "@/lib/auth/policy";
import type { RecruiterResumeEntry } from "@/lib/resumes/types";

export const dynamic = "force-dynamic";

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 40;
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

async function logRecruiterDownloadEvent(
  adminClient: NonNullable<ReturnType<typeof createServiceRoleClient>>,
  token: string,
  profileId: string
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
      event_type: "download_single",
      profile_id: profileId,
    });
  } catch {
    // Best-effort analytics hook; ignore if migration is not yet applied.
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const profileId = searchParams.get("profileId")?.trim();
  const token = searchParams.get("token")?.trim();

  if (!profileId) {
    return NextResponse.json({ error: "profileId is required" }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  // Path 1: Recruiter share token download (zero-login)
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
    const entry = ((data ?? []) as RecruiterResumeEntry[]).find(
      (r) => r.profile_id === profileId
    );
    if (!entry) {
      return NextResponse.json(
        { error: "Resume not found or share link expired" },
        { status: 404 }
      );
    }

    const adminClient = createServiceRoleClient();
    if (!adminClient) {
      return NextResponse.json(
        {
          error:
            "Server SUPABASE_SERVICE_ROLE_KEY is required for zero-login recruiter PDF downloads.",
        },
        { status: 503 }
      );
    }

    const { data: blob, error } = await adminClient.storage
      .from("resumes")
      .download(entry.storage_path);
    if (error || !blob) {
      return NextResponse.json({ error: "Could not download PDF" }, { status: 404 });
    }

    await logRecruiterDownloadEvent(adminClient, token, profileId);

    const safeName = `${entry.full_name.replace(/[^a-z0-9]+/gi, "_")}_Resume.pdf`;
    return new NextResponse(await blob.arrayBuffer(), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${safeName}"`,
        "Cache-Control": "no-store",
      },
    });
  }

  // Path 2: Authenticated owner or Resume Manager
  const caller = await getCurrentProfile();
  if (!caller) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  if (caller.id !== profileId && !canManageResumes(caller)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data: resume } = await supabase
    .from("member_resumes")
    .select("storage_path, file_name")
    .eq("profile_id", profileId)
    .maybeSingle();

  if (!resume) {
    return NextResponse.json({ error: "Resume not found" }, { status: 404 });
  }

  const { data: blob, error } = await supabase.storage
    .from("resumes")
    .download(resume.storage_path);

  if (error || !blob) {
    return NextResponse.json({ error: "Could not load PDF" }, { status: 404 });
  }

  const safeFileName = resume.file_name.replace(/[^a-zA-Z0-9._-]/g, "_") || "resume.pdf";
  return new NextResponse(await blob.arrayBuffer(), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${safeFileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
