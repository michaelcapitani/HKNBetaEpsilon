import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentProfile } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const cookieStore = await cookies();
  const hasSupabaseCookie = cookieStore
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-"));

  if (!hasSupabaseCookie) {
    return NextResponse.json(
      { profile: null },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const profile = await getCurrentProfile();
  return NextResponse.json(
    { profile },
    { headers: { "Cache-Control": "no-store" } }
  );
}
