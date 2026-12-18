import { describe, expect, it } from "vitest";
import type { UserProfile } from "./policy";
import {
  applyViewAsProfile,
  canUseViewAs,
  getAllowedViewAsOptions,
  getViewAsLabel,
  isViewAsRoleAllowedForProfile,
  OFFICER_VIEW_AS_OPTIONS,
  parseViewAsRole,
  VIEW_AS_OPTIONS,
  type ViewAsRole,
} from "./view-as";

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: "profile-1",
    auth_user_id: "auth-1",
    email: "member@umich.edu",
    uniqname: "member",
    full_name: "Test Member",
    avatar_url: null,
    membership_status: "active_member",
    academic_stage: "undergraduate",
    electee_level: null,
    is_officer: false,
    officer_title: null,
    is_advisor: false,
    is_admin: false,
    can_create_events: false,
    can_approve_any_attendance: false,
    can_edit_content: false,
    can_manage_members: false,
    can_manage_elections: false,
    can_manage_resumes: false,
    can_manage_db_cafe: false,
    open_to_contact: false,
    profile_completed: true,
    ...overrides,
  };
}

const ALL_ROLES: ViewAsRole[] = [
  "public",
  "guest",
  "electee_undergrad",
  "electee_grad",
  "active",
  "alumni",
  "officer",
];

describe("view-as helpers", () => {
  describe("canUseViewAs", () => {
    it("returns true for admins and officers, false for others", () => {
      expect(canUseViewAs(null)).toBe(false);
      expect(canUseViewAs(makeProfile({ membership_status: "umich_user" }))).toBe(false);
      expect(canUseViewAs(makeProfile({ membership_status: "active_member" }))).toBe(false);
      expect(canUseViewAs(makeProfile({ is_advisor: true }))).toBe(false);
      expect(canUseViewAs(makeProfile({ is_officer: true }))).toBe(true);
      expect(canUseViewAs(makeProfile({ is_admin: true }))).toBe(true);
    });
  });

  describe("getAllowedViewAsOptions", () => {
    it("returns all 7 options for admin, 2 electee options for officer, empty otherwise", () => {
      expect(getAllowedViewAsOptions(true, false)).toEqual(VIEW_AS_OPTIONS);
      expect(getAllowedViewAsOptions(true, true)).toEqual(VIEW_AS_OPTIONS);
      expect(getAllowedViewAsOptions(false, true)).toEqual(OFFICER_VIEW_AS_OPTIONS);
      expect(getAllowedViewAsOptions(false, false)).toEqual([]);
      expect(VIEW_AS_OPTIONS).toHaveLength(7);
      expect(OFFICER_VIEW_AS_OPTIONS.map((o) => o.value)).toEqual([
        "electee_undergrad",
        "electee_grad",
      ]);
    });
  });

  describe("isViewAsRoleAllowedForProfile", () => {
    it("returns false for null profile or null role", () => {
      const admin = makeProfile({ is_admin: true });
      expect(isViewAsRoleAllowedForProfile(null, "guest")).toBe(false);
      expect(isViewAsRoleAllowedForProfile(admin, null)).toBe(false);
      expect(isViewAsRoleAllowedForProfile(null, null)).toBe(false);
    });

    it("allows admin to preview all 7 roles", () => {
      const admin = makeProfile({ is_admin: true });
      for (const role of ALL_ROLES) {
        expect(isViewAsRoleAllowedForProfile(admin, role)).toBe(true);
      }
    });

    it("allows officer to preview only electee_undergrad and electee_grad", () => {
      const officer = makeProfile({ is_officer: true, officer_title: "Recording Secretary" });
      expect(isViewAsRoleAllowedForProfile(officer, "electee_undergrad")).toBe(true);
      expect(isViewAsRoleAllowedForProfile(officer, "electee_grad")).toBe(true);
      for (const role of [
        "public",
        "guest",
        "active",
        "alumni",
        "officer",
      ] as const) {
        expect(isViewAsRoleAllowedForProfile(officer, role)).toBe(false);
      }
    });

    it("denies regular members and guests from previewing any role", () => {
      const member = makeProfile({ membership_status: "active_member" });
      const guest = makeProfile({ membership_status: "umich_user" });
      for (const role of ALL_ROLES) {
        expect(isViewAsRoleAllowedForProfile(member, role)).toBe(false);
        expect(isViewAsRoleAllowedForProfile(guest, role)).toBe(false);
      }
    });
  });

  describe("parseViewAsRole & getViewAsLabel", () => {
    it("parses valid trimmed roles and rejects invalid values", () => {
      expect(parseViewAsRole("  electee_grad ")).toBe("electee_grad");
      expect(parseViewAsRole("public")).toBe("public");
      expect(parseViewAsRole("admin")).toBeNull();
      expect(parseViewAsRole("")).toBeNull();
      expect(parseViewAsRole(undefined)).toBeNull();
    });

    it("returns human-readable labels for known roles", () => {
      expect(getViewAsLabel("public")).toBe("Public (Signed-out)");
      expect(getViewAsLabel("electee_undergrad")).toBe("Undergrad Electee");
      expect(getViewAsLabel("officer")).toBe("Officer");
    });
  });

  describe("applyViewAsProfile", () => {
    it("lets officers preview electee tracks but ignores disallowed roles", () => {
      const officer = makeProfile({
        is_officer: true,
        can_create_events: true,
        can_manage_db_cafe: true,
      });

      const ug = applyViewAsProfile(officer, "electee_undergrad");
      expect(ug?.membership_status).toBe("electee");
      expect(ug?.electee_level).toBe("undergrad");
      expect(ug?.academic_stage).toBe("undergraduate");
      expect(ug?.is_officer).toBe(false);
      expect(ug?.can_create_events).toBe(false);
      expect(ug?.can_manage_db_cafe).toBe(false);

      const grad = applyViewAsProfile(officer, "electee_grad");
      expect(grad?.membership_status).toBe("electee");
      expect(grad?.electee_level).toBe("grad");
      expect(grad?.academic_stage).toBe("masters");

      expect(applyViewAsProfile(officer, "public")).toBe(officer);
      expect(applyViewAsProfile(officer, "alumni")).toBe(officer);
      expect(applyViewAsProfile(officer, "active")).toBe(officer);
    });

    it("lets admins preview public, guest, active, alumni, and officer safely", () => {
      const admin = makeProfile({
        is_admin: true,
        is_officer: true,
        is_advisor: true,
        can_edit_content: true,
        can_manage_members: true,
      });

      expect(applyViewAsProfile(admin, "public")).toBeNull();
      expect(applyViewAsProfile(admin, "guest")?.membership_status).toBe("umich_user");
      expect(applyViewAsProfile(admin, "active")?.membership_status).toBe("active_member");
      expect(applyViewAsProfile(admin, "alumni")?.academic_stage).toBe("alumni");

      const previewOfficer = applyViewAsProfile(admin, "officer");
      expect(previewOfficer?.is_officer).toBe(true);
      expect(previewOfficer?.is_admin).toBe(false);
      expect(previewOfficer?.is_advisor).toBe(false);
      expect(previewOfficer?.can_manage_members).toBe(false);
      expect(previewOfficer?.can_create_events).toBe(true);
      expect(previewOfficer?.can_manage_db_cafe).toBe(true);
    });
  });
});
