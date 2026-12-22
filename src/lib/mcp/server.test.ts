import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { UserProfile } from "@/lib/auth/policy";
import type { McpRequestContext } from "./context";
import { createHknMcpServer } from "./server";
import { searchDirectoryWithContext } from "./tools/members";

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    auth_user_id: "22222222-2222-4222-8222-222222222222",
    email: "testuser@umich.edu",
    uniqname: "testuser",
    full_name: "Test Member",
    avatar_url: null,
    membership_status: "electee",
    academic_stage: "undergraduate",
    electee_level: "undergrad",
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
    can_manage_db_cafe: false,
    open_to_contact: true,
    contact_visibility: "hkn_members",
    contact_topics: [],
    contact_methods: [],
    profile_completed: true,
    ...overrides,
  };
}

function makeMockSupabase(rows: unknown[] = []): SupabaseClient {
  const chain: Record<string, unknown> = {};
  const returnChain = () => chain;
  chain.select = vi.fn(returnChain);
  chain.eq = vi.fn(returnChain);
  chain.in = vi.fn(returnChain);
  chain.or = vi.fn(returnChain);
  chain.ilike = vi.fn(returnChain);
  chain.order = vi.fn(returnChain);
  chain.limit = vi.fn(async () => ({ data: rows, error: null }));
  chain.then = (resolve: (v: unknown) => unknown) =>
    Promise.resolve({ data: rows, error: null }).then(resolve);

  return {
    from: vi.fn(() => chain),
  } as unknown as SupabaseClient;
}

function makeContext(
  accessMode: "read" | "read_write",
  profileOverrides: Partial<UserProfile> = {},
  rows: unknown[] = []
): McpRequestContext {
  return {
    tokenId: "tok-1",
    tokenName: "Test Token",
    accessMode,
    profile: makeProfile(profileOverrides),
    supabase: makeMockSupabase(rows),
  };
}

function getRegisteredToolNames(
  server: ReturnType<typeof createHknMcpServer>
): string[] {
  const raw = (
    server as unknown as {
      _registeredTools?: Record<string, unknown>;
    }
  )._registeredTools;
  return Object.keys(raw ?? {}).sort();
}

function getRegisteredPromptNames(
  server: ReturnType<typeof createHknMcpServer>
): string[] {
  const raw = (
    server as unknown as {
      _registeredPrompts?: Record<string, unknown>;
    }
  )._registeredPrompts;
  return Object.keys(raw ?? {}).sort();
}

describe("createHknMcpServer tool registration matrix", () => {
  it("registers only member read tools for an electee with a read token", () => {
    const server = createHknMcpServer(
      makeContext("read", { membership_status: "electee" })
    );
    const tools = getRegisteredToolNames(server);
    const prompts = getRegisteredPromptNames(server);

    // Member read tools present
    expect(tools).toContain("search_directory");
    expect(tools).toContain("list_leadership");
    expect(tools).toContain("list_tutoring_sessions");
    expect(tools).toContain("list_tutoring_queue");
    expect(tools).toContain("list_polls");
    expect(tools).toContain("get_db_cafe_menu_and_hours");
    expect(tools).toContain("list_my_reimbursements");

    // Write tools absent
    expect(tools).not.toContain("update_tutoring_queue_status");
    expect(tools).not.toContain("vote_in_poll");
    expect(tools).not.toContain("submit_site_feedback");
    expect(tools).not.toContain("send_chapter_announcement");
    expect(tools).not.toContain("update_site_feedback_status");
    expect(tools).not.toContain("update_db_cafe_item_stock");
    expect(tools).not.toContain("review_reimbursement");

    // Officer/admin tools absent
    expect(tools).not.toContain("get_member_roster");
    expect(tools).not.toContain("list_electee_invitations");
    expect(tools).not.toContain("list_site_feedback");
    expect(tools).not.toContain("list_chapter_reimbursements");
    expect(tools).not.toContain("get_finance_summary");

    // Prompts
    expect(prompts).toContain("check-my-electee-progress");
    expect(prompts).not.toContain("officer-plan-event");
    expect(prompts).not.toContain("officer-review-attendance");
  });

  it("registers member read + write tools (no officer tools) for an electee with a read_write token", () => {
    const server = createHknMcpServer(
      makeContext("read_write", { membership_status: "electee" })
    );
    const tools = getRegisteredToolNames(server);

    // Member write tools present
    expect(tools).toContain("update_tutoring_queue_status");
    expect(tools).toContain("vote_in_poll");
    expect(tools).toContain("submit_site_feedback");

    // Officer/admin tools still absent
    expect(tools).not.toContain("get_member_roster");
    expect(tools).not.toContain("list_electee_invitations");
    expect(tools).not.toContain("send_chapter_announcement");
    expect(tools).not.toContain("list_site_feedback");
    expect(tools).not.toContain("update_site_feedback_status");
    expect(tools).not.toContain("update_db_cafe_item_stock");
    expect(tools).not.toContain("list_chapter_reimbursements");
    expect(tools).not.toContain("review_reimbursement");
    expect(tools).not.toContain("get_finance_summary");
  });

  it("registers officer tools according to role flags for an officer with a read_write token", () => {
    const server = createHknMcpServer(
      makeContext("read_write", {
        membership_status: "active_member",
        is_officer: true,
        can_create_events: true,
        can_manage_members: true,
        can_manage_db_cafe: true,
      })
    );
    const tools = getRegisteredToolNames(server);
    const prompts = getRegisteredPromptNames(server);

    expect(tools).toContain("get_member_roster");
    expect(tools).toContain("list_electee_invitations");
    expect(tools).toContain("send_chapter_announcement");
    expect(tools).toContain("list_site_feedback");
    expect(tools).toContain("update_site_feedback_status");
    expect(tools).toContain("update_db_cafe_item_stock");
    expect(tools).toContain("list_chapter_reimbursements");
    expect(tools).toContain("review_reimbursement");
    expect(tools).toContain("get_finance_summary");

    expect(prompts).toContain("check-my-electee-progress");
    expect(prompts).toContain("officer-plan-event");
    expect(prompts).toContain("officer-review-attendance");
  });

  it("gates list_electee_invitations behind canManageMembers", () => {
    const server = createHknMcpServer(
      makeContext("read_write", {
        membership_status: "active_member",
        is_officer: true,
        can_manage_members: false,
      })
    );
    const tools = getRegisteredToolNames(server);

    expect(tools).toContain("get_member_roster");
    expect(tools).not.toContain("list_electee_invitations");
  });
});

describe("searchDirectoryWithContext privacy filtering", () => {
  const sampleProfiles = [
    {
      id: "p-open-hkn",
      full_name: "Alice Open",
      email: "alice@umich.edu",
      uniqname: "alice",
      membership_status: "active_member",
      academic_stage: "undergraduate",
      major: "EE",
      grad_term: "WN 2027",
      bio: "Circuits",
      interests: ["hardware"],
      contact_visibility: "hkn_members",
      contact_topics: ["courses"],
      contact_methods: ["email"],
      open_to_contact: true,
      eecs_courses_taken: ["EECS 215"],
      tutoring_courses: ["EECS 215"],
      is_officer: false,
      officer_title: null,
      is_advisor: false,
      linkedin_url: null,
      github_url: null,
      website_url: null,
    },
    {
      id: "p-closed",
      full_name: "Bob Private",
      email: "bob@umich.edu",
      uniqname: "bob",
      membership_status: "active_member",
      academic_stage: "undergraduate",
      major: "CS",
      grad_term: "WN 2027",
      bio: "Hidden",
      interests: [],
      contact_visibility: "all_umich",
      contact_topics: [],
      contact_methods: [],
      open_to_contact: false,
      eecs_courses_taken: ["EECS 281"],
      tutoring_courses: [],
      is_officer: false,
      officer_title: null,
      is_advisor: false,
      linkedin_url: null,
      github_url: null,
      website_url: null,
    },
    {
      id: "p-officers-only",
      full_name: "Carol OfficerOnly",
      email: "carol@umich.edu",
      uniqname: "carol",
      membership_status: "active_member",
      academic_stage: "masters",
      major: "CE",
      grad_term: "WN 2027",
      bio: "Officers only",
      interests: [],
      contact_visibility: "officers_only",
      contact_topics: [],
      contact_methods: [],
      open_to_contact: true,
      eecs_courses_taken: ["EECS 370"],
      tutoring_courses: [],
      is_officer: false,
      officer_title: null,
      is_advisor: false,
      linkedin_url: null,
      github_url: null,
      website_url: null,
    },
  ];

  it("always excludes open_to_contact = false and excludes officers_only for non-officers", async () => {
    const ctx = makeContext("read", { membership_status: "electee" }, sampleProfiles);
    const result = await searchDirectoryWithContext(ctx, {});
    const ids = (result.data.members as Array<{ id: string }>).map((m) => m.id);

    expect(ids).toEqual(["p-open-hkn"]);
  });

  it("includes officers_only for officers but still excludes open_to_contact = false", async () => {
    const ctx = makeContext(
      "read",
      { membership_status: "active_member", is_officer: true },
      sampleProfiles
    );
    const result = await searchDirectoryWithContext(ctx, {});
    const ids = (result.data.members as Array<{ id: string }>).map((m) => m.id);

    expect(ids).toEqual(["p-open-hkn", "p-officers-only"]);
  });
});
