import type { UserProfile } from "./policy";

export const VIEW_AS_COOKIE_NAME = "hkn_view_as";

export type ViewAsRole =
  | "public"
  | "guest"
  | "electee_undergrad"
  | "electee_grad"
  | "active"
  | "alumni"
  | "officer";

export const VIEW_AS_OPTIONS: ReadonlyArray<{
  value: ViewAsRole;
  label: string;
}> = [
  { value: "public", label: "Public (Signed-out)" },
  { value: "guest", label: "Guest (UMich User)" },
  { value: "electee_undergrad", label: "Undergrad Electee" },
  { value: "electee_grad", label: "Grad Electee" },
  { value: "active", label: "Active Member" },
  { value: "alumni", label: "Alumni" },
  { value: "officer", label: "Officer" },
];

export const OFFICER_VIEW_AS_OPTIONS: ReadonlyArray<{
  value: ViewAsRole;
  label: string;
}> = [
  { value: "electee_undergrad", label: "Undergrad Electee" },
  { value: "electee_grad", label: "Grad Electee" },
];

const OFFICER_ALLOWED_ROLES = new Set<ViewAsRole>(
  OFFICER_VIEW_AS_OPTIONS.map((opt) => opt.value)
);

export function canUseViewAs(profile: UserProfile | null): boolean {
  return Boolean(profile && (profile.is_admin || profile.is_officer));
}

export function getAllowedViewAsOptions(
  isAdmin: boolean,
  isOfficer: boolean
): ReadonlyArray<{ value: ViewAsRole; label: string }> {
  if (isAdmin) return VIEW_AS_OPTIONS;
  if (isOfficer) return OFFICER_VIEW_AS_OPTIONS;
  return [];
}

export function isViewAsRoleAllowedForProfile(
  profile: UserProfile | null,
  role: ViewAsRole | null
): boolean {
  if (!profile || !role) return false;
  if (profile.is_admin) return true;
  if (profile.is_officer) return OFFICER_ALLOWED_ROLES.has(role);
  return false;
}

const VALID_VIEW_AS_ROLES = new Set<string>(
  VIEW_AS_OPTIONS.map((opt) => opt.value)
);

export function parseViewAsRole(
  raw: string | null | undefined
): ViewAsRole | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return VALID_VIEW_AS_ROLES.has(trimmed) ? (trimmed as ViewAsRole) : null;
}

export function getViewAsLabel(role: ViewAsRole): string {
  return (
    VIEW_AS_OPTIONS.find((opt) => opt.value === role)?.label ?? role
  );
}

/**
 * Applies a "View As" role override to a real profile when allowed by
 * `isViewAsRoleAllowedForProfile`: admins may preview any role, while officers
 * may preview `electee_undergrad` and `electee_grad`. For disallowed or
 * unauthenticated callers, returns `realProfile` unchanged.
 */
export function applyViewAsProfile(
  realProfile: UserProfile | null,
  role: ViewAsRole | null
): UserProfile | null {
  if (!isViewAsRoleAllowedForProfile(realProfile, role) || !realProfile || !role) {
    return realProfile;
  }

  if (role === "public") {
    return null;
  }

  const stripped: UserProfile = {
    ...realProfile,
    is_admin: false,
    is_advisor: false,
    is_officer: false,
    officer_title: null,
    can_create_events: false,
    can_approve_any_attendance: false,
    can_edit_content: false,
    can_manage_members: false,
    can_manage_elections: false,
    can_manage_resumes: false,
    can_manage_db_cafe: false,
    electee_level: null,
  };

  switch (role) {
    case "guest":
      return {
        ...stripped,
        membership_status: "umich_user",
      };
    case "electee_undergrad":
      return {
        ...stripped,
        membership_status: "electee",
        electee_level: "undergrad",
        academic_stage: "undergraduate",
      };
    case "electee_grad":
      return {
        ...stripped,
        membership_status: "electee",
        electee_level: "grad",
        academic_stage: "masters",
      };
    case "active":
      return {
        ...stripped,
        membership_status: "active_member",
      };
    case "alumni":
      return {
        ...stripped,
        membership_status: "alumni",
        academic_stage: "alumni",
      };
    case "officer":
      return {
        ...stripped,
        membership_status: "active_member",
        is_officer: true,
        officer_title: "Officer (Preview)",
        can_create_events: true,
        can_manage_db_cafe: true,
      };
  }
}
