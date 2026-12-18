import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseConfig } from "./config";
import type { UserProfile } from "@/lib/auth/policy";
import {
  applyViewAsProfile,
  canUseViewAs,
  isViewAsRoleAllowedForProfile,
  parseViewAsRole,
  VIEW_AS_COOKIE_NAME,
  type ViewAsRole,
} from "@/lib/auth/view-as";

const USER_PROFILE_COLUMNS =
  "id, auth_user_id, email, uniqname, full_name, avatar_url, membership_status, academic_stage, electee_level, is_officer, officer_title, officer_description, is_advisor, is_admin, can_create_events, can_approve_any_attendance, can_edit_content, can_manage_members, can_manage_elections, can_manage_resumes, can_manage_db_cafe, open_to_contact, contact_visibility, contact_topics, contact_methods, profile_completed, major, grad_term, initiation_term, bio, interests, eecs_courses_taken, eecs_special_topics, non_eecs_courses, tutoring_courses, ieee_member_number, gcal_auto_sync, linkedin_url, github_url, website_url";

/**
 * Cookie-free public Supabase client for cacheable/ISR read-only queries
 * (public CMS, leadership, awards, sponsors, tutoring, semesters).
 */
export function createPublicSupabaseClient() {
  const config = getSupabaseConfig();
  if (!config) return null;

  return createClient(config.url, config.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export async function createServerSupabaseClient() {
  const config = getSupabaseConfig();
  if (!config) return null;

  const cookieStore = await cookies();

  return createServerClient(config.url, config.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Component renders cannot mutate cookies directly; middleware handles refresh.
        }
      },
    },
  });
}

/**
 * Returns the real authenticated user's profile from Supabase, completely
 * ignoring any Admin "View As" preview cookie. Use this whenever verifying
 * whether the real caller is an admin (e.g. toggling View As mode).
 */
export const getRealCurrentProfile = cache(
  async (): Promise<UserProfile | null> => {
    const supabase = await createServerSupabaseClient();
    if (!supabase) return null;

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return null;

    const { data } = await supabase
      .from("profiles")
      .select(USER_PROFILE_COLUMNS)
      .eq("auth_user_id", user.id)
      .maybeSingle<UserProfile>();

    return data ?? null;
  }
);

/**
 * Returns the active "View As" preview role, or null if the real user
 * is not permitted to use that preview role or no valid preview cookie is set.
 */
export const getActiveViewAsRole = cache(
  async (): Promise<ViewAsRole | null> => {
    const realProfile = await getRealCurrentProfile();
    if (!realProfile) return null;

    const cookieStore = await cookies();
    const viewAsRole = parseViewAsRole(cookieStore.get(VIEW_AS_COOKIE_NAME)?.value);
    if (!viewAsRole || !isViewAsRoleAllowedForProfile(realProfile, viewAsRole)) {
      return null;
    }

    return viewAsRole;
  }
);

export const getCurrentProfile = cache(async (): Promise<UserProfile | null> => {
  const realProfile = await getRealCurrentProfile();
  if (!canUseViewAs(realProfile)) return realProfile;

  const viewAs = await getActiveViewAsRole();
  return applyViewAsProfile(realProfile, viewAs);
});

export async function getMyCalendarFeedToken(
  profileId: string
): Promise<string | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("profile_calendar_tokens")
    .select("token")
    .eq("profile_id", profileId)
    .maybeSingle();

  return (data?.token as string | undefined) ?? null;
}
