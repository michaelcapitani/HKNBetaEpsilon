import { describe, expect, it } from "vitest";
import {
  canAccessAdminConsole,
  canEditSiteContent,
  canManageAdminFlags,
  canManageMembers,
  canViewRoster,
  extractUniqname,
  isEmailPermitted,
  isHknMember,
  isUmichEmail,
  needsElecteeOnboarding,
  sanitizeExternalUrl,
  sanitizeLinkUrl,
  sanitizeRedirectPath,
  type UserProfile,
} from "./policy";
import { applyViewAsProfile, parseViewAsRole } from "./view-as";

const baseProfile = {
  membership_status: "umich_user" as const,
  is_admin: false,
  is_advisor: false,
  is_officer: false,
  can_edit_content: false,
  can_manage_members: false,
  can_manage_elections: false,
  can_manage_resumes: false,
  can_create_events: false,
  can_approve_any_attendance: false,
  profile_completed: false,
};

describe("auth policy helpers", () => {
  it("validates @umich.edu emails and extracts uniqnames", () => {
    expect(isUmichEmail("mcap@umich.edu")).toBe(true);
    expect(isUmichEmail("MCAP@UMICH.EDU ")).toBe(true);
    expect(isUmichEmail("someone@gmail.com")).toBe(false);
    expect(extractUniqname("mcap@umich.edu")).toBe("mcap");
    expect(extractUniqname("alumni@ieee.org")).toBeNull();
  });

  it("permits @umich.edu emails and allowlisted non-umich emails", () => {
    expect(isEmailPermitted("student@umich.edu")).toBe(true);
    expect(isEmailPermitted("alumni@example.com")).toBe(false);
    expect(isEmailPermitted("alumni@example.com", ["ALUMNI@example.com"])).toBe(true);
  });

  it("evaluates two-layer admin, member manager, and roster permissions", () => {
    expect(canAccessAdminConsole(null)).toBe(false);
    expect(canAccessAdminConsole(baseProfile)).toBe(false);
    expect(canAccessAdminConsole({ ...baseProfile, can_manage_members: true })).toBe(true);
    expect(canManageMembers(baseProfile)).toBe(false);
    expect(canManageMembers({ ...baseProfile, can_manage_members: true })).toBe(true);
    expect(canManageMembers({ ...baseProfile, is_admin: true })).toBe(true);
    const memberManager = { ...baseProfile, can_manage_members: true };
    expect(canManageAdminFlags(memberManager)).toBe(false);
    expect(canManageAdminFlags({ ...baseProfile, is_advisor: true })).toBe(true);
    expect(canViewRoster({ ...baseProfile, is_officer: true })).toBe(true);
    expect(canEditSiteContent({ ...baseProfile, can_edit_content: true })).toBe(true);
  });

  it("evaluates HKN membership tier and electee onboarding", () => {
    expect(isHknMember(baseProfile)).toBe(false);
    expect(isHknMember({ ...baseProfile, membership_status: "electee" })).toBe(true);
    expect(isHknMember({ ...baseProfile, membership_status: "alumni" })).toBe(true);
    expect(needsElecteeOnboarding({ membership_status: "electee", profile_completed: false })).toBe(true);
    expect(needsElecteeOnboarding({ membership_status: "electee", profile_completed: true })).toBe(false);
    expect(needsElecteeOnboarding({ membership_status: "active_member", profile_completed: false })).toBe(false);
  });

  it("sanitizes redirect paths and external URLs safely", () => {
    expect(sanitizeRedirectPath("/admin")).toBe("/admin");
    expect(sanitizeRedirectPath("https://evil.example")).toBe("/");
    expect(sanitizeRedirectPath("//evil.example")).toBe("/");
    expect(sanitizeRedirectPath("/\\evil.example")).toBe("/");
    expect(sanitizeRedirectPath(null)).toBe("/");

    expect(sanitizeExternalUrl("linkedin.com/in/mcap")).toBe("https://linkedin.com/in/mcap");
    expect(sanitizeExternalUrl("https://github.com/hkn")).toBe("https://github.com/hkn");
    expect(sanitizeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeExternalUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(sanitizeExternalUrl("mailto:hkn-officers@umich.edu")).toBeNull();
    expect(sanitizeExternalUrl("")).toBeNull();

    expect(
      sanitizeLinkUrl("mailto:hkn-officers@umich.edu", { allowMailto: true })
    ).toBe("mailto:hkn-officers@umich.edu");
    expect(
      sanitizeLinkUrl("javascript:alert(1)", { allowMailto: true })
    ).toBeNull();
  });

  it("enforces admin-only View As role preview safely", () => {
    expect(parseViewAsRole("public")).toBe("public");
    expect(parseViewAsRole("electee_undergrad")).toBe("electee_undergrad");
    expect(parseViewAsRole("officer")).toBe("officer");
    expect(parseViewAsRole("admin")).toBeNull();
    expect(parseViewAsRole("superadmin")).toBeNull();
    expect(parseViewAsRole("")).toBeNull();
    expect(parseViewAsRole(null)).toBeNull();

    const fullUser: UserProfile = {
      id: "p1",
      auth_user_id: "u1",
      email: "admin@umich.edu",
      uniqname: "admin",
      full_name: "Admin User",
      avatar_url: null,
      membership_status: "active_member",
      academic_stage: "undergraduate",
      electee_level: null,
      is_officer: true,
      officer_title: "Webmaster",
      is_advisor: false,
      is_admin: true,
      can_create_events: true,
      can_approve_any_attendance: true,
      can_edit_content: true,
      can_manage_members: true,
      can_manage_elections: true,
      can_manage_resumes: true,
      can_manage_db_cafe: true,
      open_to_contact: false,
      profile_completed: true,
    };

    // Non-admins can NEVER apply a view-as override
    const nonAdmin: UserProfile = { ...fullUser, is_admin: false };
    expect(applyViewAsProfile(nonAdmin, "officer")).toBe(nonAdmin);
    expect(applyViewAsProfile(nonAdmin, "public")).toBe(nonAdmin);
    expect(applyViewAsProfile(null, "officer")).toBeNull();

    // Admin viewing as public sees null profile
    expect(applyViewAsProfile(fullUser, "public")).toBeNull();

    // Admin viewing as guest sees umich_user with no privileges
    const guest = applyViewAsProfile(fullUser, "guest");
    expect(guest?.membership_status).toBe("umich_user");
    expect(isHknMember(guest)).toBe(false);
    expect(canAccessAdminConsole(guest)).toBe(false);

    // Admin viewing as undergrad/grad electee
    const ug = applyViewAsProfile(fullUser, "electee_undergrad");
    expect(ug?.membership_status).toBe("electee");
    expect(ug?.electee_level).toBe("undergrad");
    expect(canAccessAdminConsole(ug)).toBe(false);

    const grad = applyViewAsProfile(fullUser, "electee_grad");
    expect(grad?.membership_status).toBe("electee");
    expect(grad?.electee_level).toBe("grad");
    expect(canAccessAdminConsole(grad)).toBe(false);

    // Admin viewing as active or alumni
    const active = applyViewAsProfile(fullUser, "active");
    expect(active?.membership_status).toBe("active_member");
    expect(canAccessAdminConsole(active)).toBe(false);

    const alumni = applyViewAsProfile(fullUser, "alumni");
    expect(alumni?.membership_status).toBe("alumni");
    expect(canAccessAdminConsole(alumni)).toBe(false);

    // Admin viewing as officer sees officer permissions without admin/advisor flags
    const officer = applyViewAsProfile(fullUser, "officer");
    expect(officer?.is_officer).toBe(true);
    expect(officer?.is_admin).toBe(false);
    expect(canAccessAdminConsole(officer)).toBe(true);
    expect(canManageAdminFlags(officer)).toBe(false);
    expect(canEditSiteContent(officer)).toBe(false);
  });
});
