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
} from "./policy";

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
});
