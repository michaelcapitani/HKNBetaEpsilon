import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient, getCurrentProfile } from "@/lib/supabase/server";
import { canManageProgress, canViewRoster } from "@/lib/auth/policy";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "Missing submission id." }, { status: 400 });
  }

  const caller = await getCurrentProfile();
  if (!caller) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  const { data: submission, error } = await supabase
    .from("requirement_submissions")
    .select("id, profile_id, storage_path, file_name")
    .eq("id", id)
    .maybeSingle();

  if (error || !submission) {
    return NextResponse.json({ error: "Submission not found." }, { status: 404 });
  }

  const allowed =
    submission.profile_id === caller.id ||
    canViewRoster(caller) ||
    canManageProgress(caller);

  if (!allowed) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const { data: blob, error: dlError } = await supabase.storage
    .from("requirement_submissions")
    .download(submission.storage_path);

  if (dlError || !blob) {
    return NextResponse.json(
      { error: "Could not download PDF file." },
      { status: 500 }
    );
  }

  const safeName = (submission.file_name || "submission.pdf").replace(
    /[^a-zA-Z0-9._-]/g,
    "_"
  );
  const buffer = await blob.arrayBuffer();

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${safeName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
