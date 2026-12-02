export type MembershipStatus =
  | "umich_user"
  | "electee"
  | "active_member"
  | "inactive_member"
  | "alumni";

export interface UserProfile {
  id: string;
  auth_user_id: string | null;
  email: string;
  uniqname: string | null;
  full_name: string;
  avatar_url: string | null;
  membership_status: MembershipStatus;
  is_officer: boolean;
  officer_title: string | null;
  is_advisor: boolean;
  is_admin: boolean;
  can_create_events: boolean;
  can_approve_any_attendance: boolean;
  can_edit_content: boolean;
  can_manage_members: boolean;
  can_manage_elections: boolean;
  can_manage_resumes: boolean;
  open_to_contact: boolean;
  profile_completed: boolean;
  calendar_feed_token: string;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isUmichEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return /^[a-z0-9._%+-]+@umich\.edu$/.test(normalized);
}

export function extractUniqname(email: string): string | null {
  const normalized = normalizeEmail(email);
  if (!isUmichEmail(normalized)) return null;
  return normalized.split("@")[0] ?? null;
}

export function isEmailPermitted(
  email: string,
  allowlistedEmails: readonly string[] = []
): boolean {
  const normalized = normalizeEmail(email);
  if (isUmichEmail(normalized)) return true;
  return allowlistedEmails.some((allowed) => normalizeEmail(allowed) === normalized);
}

export function canAccessAdminConsole(profile: Pick<
  UserProfile,
  | "is_admin"
  | "is_advisor"
  | "is_officer"
  | "can_edit_content"
  | "can_manage_members"
  | "can_manage_elections"
  | "can_manage_resumes"
  | "can_create_events"
  | "can_approve_any_attendance"
> | null): boolean {
  if (!profile) return false;
  return Boolean(
    profile.is_admin ||
      profile.is_advisor ||
      profile.is_officer ||
      profile.can_edit_content ||
      profile.can_manage_members ||
      profile.can_manage_elections ||
      profile.can_manage_resumes ||
      profile.can_create_events ||
      profile.can_approve_any_attendance
  );
}

export function canEditSiteContent(
  profile: Pick<UserProfile, "is_admin" | "can_edit_content"> | null
): boolean {
  if (!profile) return false;
  return Boolean(profile.is_admin || profile.can_edit_content);
}

export function sanitizeRedirectPath(nextPath: string | null | undefined): string {
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return "/";
  }
  return nextPath;
}
