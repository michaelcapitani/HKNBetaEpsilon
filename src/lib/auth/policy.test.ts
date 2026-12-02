import { describe, expect, it } from "vitest";
import {
  canAccessAdminConsole,
  extractUniqname,
  isEmailPermitted,
  isUmichEmail,
  normalizeEmail,
  sanitizeRedirectPath,
} from "./policy";

describe("auth policy helpers", () => {
  it("normalizes email casing and whitespace", () => {
    expect(normalizeEmail("  MCap@UMICH.EDU ")).toBe("mcap@umich.edu");
  });

  it("recognizes valid @umich.edu addresses and rejects lookalikes", () => {
    expect(isUmichEmail("mcap@umich.edu")).toBe(true);
    expect(isUmichEmail("ALUM.123@UMICH.EDU")).toBe(true);
    expect(isUmichEmail("user@evil-umich.edu")).toBe(false);
    expect(isUmichEmail("user@umich.edu.evil.com")).toBe(false);
    expect(isUmichEmail("user@gmail.com")).toBe(false);
  });

  it("extracts uniqname only for @umich.edu emails", () => {
    expect(extractUniqname("mcap@umich.edu")).toBe("mcap");
    expect(extractUniqname("alumni@gmail.com")).toBeNull();
  });

  it("permits @umich.edu automatically and non-umich emails only when allowlisted", () => {
    const allowlist = ["advisor@ieee.org", "Alumni.Person@gmail.com"];
    expect(isEmailPermitted("student@umich.edu", allowlist)).toBe(true);
    expect(isEmailPermitted("advisor@ieee.org", allowlist)).toBe(true);
    expect(isEmailPermitted("alumni.person@gmail.com", allowlist)).toBe(true);
    expect(isEmailPermitted("stranger@gmail.com", allowlist)).toBe(false);
  });

  it("checks admin console access across two-layer positions and granular flags", () => {
    const base = {
      is_admin: false,
      is_advisor: false,
      is_officer: false,
      can_edit_content: false,
      can_manage_members: false,
      can_manage_elections: false,
      can_manage_resumes: false,
      can_create_events: false,
      can_approve_any_attendance: false,
    };

    expect(canAccessAdminConsole(null)).toBe(false);
    expect(canAccessAdminConsole(base)).toBe(false);
    expect(canAccessAdminConsole({ ...base, is_admin: true })).toBe(true);
    expect(canAccessAdminConsole({ ...base, is_advisor: true })).toBe(true);
    expect(canAccessAdminConsole({ ...base, can_create_events: true })).toBe(true);
  });

  it("sanitizes post-login redirect paths to prevent open redirects", () => {
    expect(sanitizeRedirectPath("/admin")).toBe("/admin");
    expect(sanitizeRedirectPath("/events/123?tab=shifts")).toBe("/events/123?tab=shifts");
    expect(sanitizeRedirectPath("https://evil.example.com")).toBe("/");
    expect(sanitizeRedirectPath("//evil.example.com")).toBe("/");
    expect(sanitizeRedirectPath(null)).toBe("/");
  });
});
