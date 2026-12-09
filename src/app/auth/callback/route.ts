import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  needsElecteeOnboarding,
  sanitizeRedirectPath,
  type UserProfile,
} from "@/lib/auth/policy";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextPath = sanitizeRedirectPath(searchParams.get("next"));

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=auth_failed`);
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.redirect(`${origin}/login?error=auth_failed`);
  }

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    return NextResponse.redirect(`${origin}/login?error=auth_failed`);
  }

  // Enforce @umich.edu OR allowlisted email & auto-claim pre-seeded profile
  const { data: claimedProfile, error: claimError } =
    await supabase.rpc("claim_my_profile");
  if (claimError) {
    await supabase.auth.signOut();
    const reason = claimError.message.includes("EMAIL_NOT_ALLOWED")
      ? "email_not_allowed"
      : "auth_failed";
    return NextResponse.redirect(`${origin}/login?error=${reason}`);
  }

  // Route newly approved electees with incomplete profiles to Guided Onboarding,
  // preserving ?next= so QR check-in deep links survive first-time onboarding
  if (
    claimedProfile &&
    needsElecteeOnboarding(claimedProfile as Partial<UserProfile> as UserProfile)
  ) {
    const onboardingUrl =
      nextPath && nextPath !== "/"
        ? `${origin}/onboarding?next=${encodeURIComponent(nextPath)}`
        : `${origin}/onboarding`;
    return NextResponse.redirect(onboardingUrl);
  }

  return NextResponse.redirect(`${origin}${nextPath}`);
}
