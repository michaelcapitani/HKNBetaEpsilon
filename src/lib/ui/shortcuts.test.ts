import { describe, expect, it } from "vitest";
import type { UserProfile } from "@/lib/auth/policy";
import {
  filterCommandItems,
  getCommandItems,
  isEditableTarget,
  resolveGoChordRoute,
} from "./shortcuts";

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: "u1",
    auth_user_id: "a1",
    email: "student@umich.edu",
    uniqname: "student",
    full_name: "Test Student",
    avatar_url: null,
    membership_status: "umich_user",
    is_officer: false,
    officer_title: null,
    officer_description: null,
    is_advisor: false,
    is_admin: false,
    can_create_events: false,
    can_approve_any_attendance: false,
    can_edit_content: false,
    can_manage_members: false,
    can_manage_elections: false,
    can_manage_resumes: false,
    open_to_contact: false,
    profile_completed: true,
    major: "CE",
    grad_term: "WN27",
    initiation_term: null,
    ...overrides,
  };
}

describe("isEditableTarget", () => {
  it("blocks shortcuts in input, textarea, select, and contenteditable elements", () => {
    expect(isEditableTarget({ tagName: "INPUT" } as unknown as EventTarget)).toBe(true);
    expect(isEditableTarget({ tagName: "textarea" } as unknown as EventTarget)).toBe(true);
    expect(isEditableTarget({ tagName: "SELECT" } as unknown as EventTarget)).toBe(true);
    expect(
      isEditableTarget({ tagName: "DIV", isContentEditable: true } as unknown as EventTarget)
    ).toBe(true);
    expect(
      isEditableTarget({
        tagName: "DIV",
        getAttribute: (name: string) => (name === "role" ? "textbox" : null),
      } as unknown as EventTarget)
    ).toBe(true);
  });

  it("allows shortcuts on non-editable elements", () => {
    expect(isEditableTarget(null)).toBe(false);
    expect(isEditableTarget({ tagName: "BODY" } as unknown as EventTarget)).toBe(false);
    expect(isEditableTarget({ tagName: "BUTTON" } as unknown as EventTarget)).toBe(false);
  });
});

describe("getCommandItems & filterCommandItems", () => {
  it("scopes commands by role (public vs member vs admin)", () => {
    const publicItems = getCommandItems(null);
    expect(publicItems.some((i) => i.href === "/login")).toBe(true);
    expect(publicItems.some((i) => i.href === "/admin")).toBe(false);
    expect(publicItems.some((i) => i.href === "/progress")).toBe(false);

    const activeItems = getCommandItems(makeProfile({ membership_status: "active_member" }));
    expect(activeItems.some((i) => i.href === "/progress")).toBe(true);
    expect(activeItems.some((i) => i.href === "/elections")).toBe(true);
    expect(activeItems.some((i) => i.href === "/admin")).toBe(false);

    const adminItems = getCommandItems(makeProfile({ is_admin: true }));
    expect(adminItems.some((i) => i.href === "/admin")).toBe(true);
    expect(adminItems.some((i) => i.href === "/admin/sponsors")).toBe(true);
  });

  it("filters items across label, description, group, and keywords", () => {
    const adminItems = getCommandItems(makeProfile({ is_admin: true }));
    const results = filterCommandItems(adminItems, "dark mode");
    expect(results.some((i) => i.actionId === "toggle-theme")).toBe(true);

    const qrResults = filterCommandItems(adminItems, "qr");
    expect(qrResults.some((i) => i.href === "/admin/events")).toBe(true);
  });
});

describe("resolveGoChordRoute", () => {
  it("resolves public routes for anyone and guards member/admin routes", () => {
    expect(resolveGoChordRoute("h", null)).toBe("/");
    expect(resolveGoChordRoute("e", null)).toBe("/events");
    expect(resolveGoChordRoute("m", null)).toBeNull();
    expect(resolveGoChordRoute("p", null)).toBeNull();
    expect(resolveGoChordRoute("a", null)).toBeNull();

    const active = makeProfile({ membership_status: "active_member" });
    expect(resolveGoChordRoute("m", active)).toBe("/members");
    expect(resolveGoChordRoute("p", active)).toBe("/progress");
    expect(resolveGoChordRoute("v", active)).toBe("/elections");
    expect(resolveGoChordRoute("a", active)).toBeNull();

    const admin = makeProfile({ is_admin: true });
    expect(resolveGoChordRoute("a", admin)).toBe("/admin");
  });
});
