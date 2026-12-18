import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { VIEW_AS_COOKIE_NAME } from "@/lib/auth/view-as";

export async function POST(request: Request) {
  const { origin } = new URL(request.url);
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  const response = NextResponse.redirect(`${origin}/`, { status: 303 });
  response.cookies.delete(VIEW_AS_COOKIE_NAME);
  return response;
}
