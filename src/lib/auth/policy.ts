export type MembershipStatus =
  | "umich_user"
  | "electee"
  | "active_member"
  | "inactive_member"
  | "alumni";

export type ElecteeLevel = "undergrad" | "grad";

export const ELECTEE_LEVEL_OPTIONS: ReadonlyArray<{
  value: ElecteeLevel;
  label: string;
}> = [
  { value: "undergrad", label: "Undergraduate Electee" },
  { value: "grad", label: "Graduate Electee" },
];

export const MEMBERSHIP_STATUS_OPTIONS: ReadonlyArray<{
  value: MembershipStatus;
  label: string;
}> = [
  { value: "umich_user", label: "UMich User" },
  { value: "electee", label: "Electee" },
  { value: "active_member", label: "Active Member" },
  { value: "inactive_member", label: "Inactive Member" },
  { value: "alumni", label: "Alumni" },
];

export interface UserProfile {
  id: string;
  auth_user_id: string | null;
  email: string;
  uniqname: string | null;
  full_name: string;
  avatar_url: string | null;
  membership_status: MembershipStatus;
  academic_stage?: "undergraduate" | "masters" | "phd" | "alumni" | null;
  electee_level?: ElecteeLevel | null;
  is_officer: boolean;
  officer_title: string | null;
  officer_description?: string | null;
  is_advisor: boolean;
  is_admin: boolean;
  can_create_events: boolean;
  can_approve_any_attendance: boolean;
  can_edit_content: boolean;
  can_manage_members: boolean;
  can_manage_elections: boolean;
  can_manage_resumes: boolean;
  can_manage_db_cafe?: boolean;
  open_to_contact: boolean;
  contact_visibility?: "private" | "officers_only" | "hkn_members" | "all_umich" | null;
  contact_topics?: string[] | null;
  contact_methods?: string[] | null;
  profile_completed: boolean;
  calendar_feed_token?: string;
  major?: string | null;
  grad_term?: string | null;
  initiation_term?: string | null;
  bio?: string | null;
  interests?: string[] | null;
  eecs_courses_taken?: string[] | null;
  eecs_special_topics?: Array<{ code: string; topic: string }> | null;
  non_eecs_courses?: string[] | null;
  tutoring_courses?: string[] | null;
  ieee_member_number?: string | null;
  gcal_auto_sync?: boolean;
  linkedin_url?: string | null;
  github_url?: string | null;
  website_url?: string | null;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmailFormat(email: string): boolean {
  const normalized = normalizeEmail(email);
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(normalized);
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
  | "can_manage_db_cafe"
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
      profile.can_manage_db_cafe ||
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

export function canManageMembers(
  profile: Pick<UserProfile, "is_admin" | "can_manage_members"> | null
): boolean {
  if (!profile) return false;
  return Boolean(profile.is_admin || profile.can_manage_members);
}

export function canManageAdminFlags(
  profile: Pick<UserProfile, "is_admin" | "is_advisor"> | null
): boolean {
  if (!profile) return false;
  return Boolean(profile.is_admin || profile.is_advisor);
}

export function canCreateEvents(
  profile: Pick<UserProfile, "is_admin" | "is_officer" | "can_create_events"> | null
): boolean {
  if (!profile) return false;
  return Boolean(profile.is_admin || profile.is_officer || profile.can_create_events);
}

export function canApproveEvent(
  profile: Pick<
    UserProfile,
    "id" | "is_admin" | "can_approve_any_attendance"
  > | null,
  eventCreatedBy: string | null | undefined
): boolean {
  if (!profile) return false;
  return Boolean(
    profile.is_admin ||
      profile.can_approve_any_attendance ||
      (eventCreatedBy && profile.id === eventCreatedBy)
  );
}

export function canManageProgress(
  profile: Pick<
    UserProfile,
    "is_admin" | "can_manage_members" | "can_approve_any_attendance"
  > | null
): boolean {
  if (!profile) return false;
  return Boolean(
    profile.is_admin ||
      profile.can_manage_members ||
      profile.can_approve_any_attendance
  );
}

export function canManageResumes(
  profile: Pick<UserProfile, "is_admin" | "can_manage_resumes"> | null
): boolean {
  if (!profile) return false;
  return Boolean(profile.is_admin || profile.can_manage_resumes);
}

export function canManageElections(
  profile: Pick<UserProfile, "is_admin" | "can_manage_elections"> | null
): boolean {
  if (!profile) return false;
  return Boolean(profile.is_admin || profile.can_manage_elections);
}

export function canManageDbCafe(
  profile: Pick<
    UserProfile,
    "is_admin" | "is_officer" | "can_manage_db_cafe"
  > | null
): boolean {
  if (!profile) return false;
  return Boolean(
    profile.is_admin || profile.is_officer || profile.can_manage_db_cafe
  );
}

export function canManageNationals(
  profile: Pick<UserProfile, "is_admin" | "is_officer" | "is_advisor"> | null
): boolean {
  if (!profile) return false;
  return Boolean(profile.is_admin || profile.is_officer || profile.is_advisor);
}

export function canManagePhotocomp(
  profile: Pick<
    UserProfile,
    "is_admin" | "is_officer" | "can_edit_content"
  > | null
): boolean {
  if (!profile) return false;
  return Boolean(
    profile.is_admin || profile.is_officer || profile.can_edit_content
  );
}

export function canViewRoster(
  profile: Pick<
    UserProfile,
    "is_admin" | "is_advisor" | "is_officer" | "can_manage_members"
  > | null
): boolean {
  if (!profile) return false;
  return Boolean(
    profile.is_admin ||
      profile.is_advisor ||
      profile.is_officer ||
      profile.can_manage_members
  );
}

export function isHknMember(
  profile: Pick<
    UserProfile,
    "membership_status" | "is_admin" | "is_advisor" | "is_officer"
  > | null
): boolean {
  if (!profile) return false;
  if (profile.is_admin || profile.is_advisor || profile.is_officer) return true;
  return profile.membership_status !== "umich_user";
}

export function needsElecteeOnboarding(
  profile: Pick<UserProfile, "membership_status" | "profile_completed"> | null
): boolean {
  if (!profile) return false;
  return profile.membership_status === "electee" && !profile.profile_completed;
}

export function formatMembershipStatus(status: MembershipStatus): string {
  switch (status) {
    case "umich_user":
      return "UMich User";
    case "electee":
      return "Electee";
    case "active_member":
      return "Active Member";
    case "inactive_member":
      return "Inactive Member";
    case "alumni":
      return "Alumni";
  }
}

export function sanitizeExternalUrl(raw: string | null | undefined): string | null {
  return sanitizeLinkUrl(raw, { allowMailto: false });
}

export function sanitizeLinkUrl(
  raw: string | null | undefined,
  options?: { allowMailto?: boolean }
): string | null {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return null;

  // Reject explicit non-allowed schemes (e.g., javascript:, data:, vbscript:)
  const schemeMatch = trimmed.match(/^([a-z][a-z0-9+.-]*):/i);
  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    if (scheme === "mailto") {
      return options?.allowMailto ? trimmed : null;
    }
    if (scheme !== "http" && scheme !== "https") {
      return null;
    }
  }

  try {
    const parsed = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    );
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeRedirectPath(nextPath: string | null | undefined): string {
  if (
    !nextPath ||
    !nextPath.startsWith("/") ||
    nextPath.startsWith("//") ||
    nextPath.includes("\\")
  ) {
    return "/";
  }
  try {
    const parsed = new URL(nextPath, "http://localhost");
    if (parsed.origin !== "http://localhost") return "/";
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/";
  }
}
