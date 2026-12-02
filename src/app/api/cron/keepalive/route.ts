import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Weekly Vercel Cron keepalive endpoint (`vercel.json`: Mondays at 09:00 UTC).
 * Runs a lightweight read-only query against `public.semesters` so the Supabase
 * free-tier PostgreSQL instance never auto-pauses during summer/winter breaks.
 */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase not configured" }, { status: 503 });
  }

  const { count, error } = await supabase
    .from("semesters")
    .select("id", { count: "exact", head: true });

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    semestersCount: count ?? 0,
    checkedAt: new Date().toISOString(),
  });
}
