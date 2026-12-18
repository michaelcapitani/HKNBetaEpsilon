import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  getActiveViewAsRole,
  getRealCurrentProfile,
} from "@/lib/supabase/server";
import { applyViewAsProfile } from "@/lib/auth/view-as";

export const dynamic = "force-dynamic";

export async function GET() {
  const cookieStore = await cookies();
  const hasSupabaseCookie = cookieStore
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-"));

  if (!hasSupabaseCookie) {
    return NextResponse.json(
      { profile: null, realIsAdmin: false, viewAs: null },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const realProfile = await getRealCurrentProfile();
  const realIsAdmin = Boolean(realProfile?.is_admin);
  const viewAs = realIsAdmin ? await getActiveViewAsRole() : null;
  const profile = applyViewAsProfile(realProfile, viewAs);

  return NextResponse.json(
    { profile, realIsAdmin, viewAs },
    { headers: { "Cache-Control": "no-store" } }
  );
}
