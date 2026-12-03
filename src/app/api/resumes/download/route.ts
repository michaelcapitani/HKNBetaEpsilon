import { NextResponse } from "next/server";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { canManageResumes } from "@/lib/auth/policy";
import type { RecruiterResumeEntry } from "@/lib/resumes/types";

export const dynamic = "force-dynamic";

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
