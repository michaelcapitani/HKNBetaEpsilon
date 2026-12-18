"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { getRealCurrentProfile } from "@/lib/supabase/server";
import {
  canUseViewAs,
  getViewAsLabel,
  isViewAsRoleAllowedForProfile,
  parseViewAsRole,
  VIEW_AS_COOKIE_NAME,
  type ViewAsRole,
} from "@/lib/auth/view-as";

export interface ViewAsActionResult {
  ok: boolean;
  viewAs: ViewAsRole | null;
  message: string;
}

const VIEW_AS_MAX_AGE_SECONDS = 60 * 60 * 4; // 4 hours

/**
 * Admin-only server action to enter, switch, or exit "View As" role preview.
 * Strictly verifies the real authenticated user has `is_admin === true`.
 * Never weakens PostgreSQL RLS.
 */
export async function setViewAsRoleAction(
  role: string | null
): Promise<ViewAsActionResult> {
  const realProfile = await getRealCurrentProfile();
  if (!canUseViewAs(realProfile)) {
    return {
      ok: false,
      viewAs: null,
      message: "Admin or officer permission required.",
    };
  }

  const cookieStore = await cookies();

  if (!role || role === "none") {
    cookieStore.delete(VIEW_AS_COOKIE_NAME);
    revalidatePath("/", "layout");
    return {
      ok: true,
      viewAs: null,
      message: "Exited View As preview mode.",
    };
  }

  const parsed = parseViewAsRole(role);
  if (!parsed || !isViewAsRoleAllowedForProfile(realProfile, parsed)) {
    return {
      ok: false,
      viewAs: null,
      message: "You do not have permission to preview that role.",
    };
  }

  cookieStore.set(VIEW_AS_COOKIE_NAME, parsed, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: VIEW_AS_MAX_AGE_SECONDS,
  });

  revalidatePath("/", "layout");

  return {
    ok: true,
    viewAs: parsed,
    message: `Viewing site as ${getViewAsLabel(parsed)}.`,
  };
}
