import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { UserProfile } from "@/lib/auth/policy";
import {
  MCP_TOKEN_PREFIX,
  checkMcpRateLimit,
  extractBearerToken,
  generateMcpToken,
  hashMcpToken,
  resetMcpRateLimitsForTests,
} from "./auth";
import { mcpError, mcpOk, withMcpTool, type McpRequestContext } from "./context";

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: "prof-1",
    auth_user_id: "auth-1",
    email: "member@umich.edu",
    uniqname: "member",
    full_name: "Test Member",
    avatar_url: null,
    membership_status: "active_member",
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
    open_to_contact: false,
    profile_completed: true,
    ...overrides,
  };
}

function makeMockSupabase() {
  const inserted: Array<Record<string, unknown>> = [];
  const insert = vi.fn(async (row: Record<string, unknown>) => {
    inserted.push(row);
    return { error: null };
  });
  const from = vi.fn(() => ({ insert }));
  return {
    client: { from } as unknown as SupabaseClient,
    from,
    insert,
    inserted,
  };
}

function makeContext(overrides: Partial<McpRequestContext> = {}) {
  const mockDb = makeMockSupabase();
  const ctx: McpRequestContext = {
    tokenId: "tok-1",
    tokenName: "Test Token",
    accessMode: "read",
    profile: makeProfile(),
    supabase: mockDb.client,
    ...overrides,
  };
  return { ctx, mockDb };
}

describe("MCP token utilities", () => {
  it("generates tokens with expected prefix and matching SHA-256 hash", () => {
    const first = generateMcpToken();
    const second = generateMcpToken();

    expect(first.rawToken.startsWith(MCP_TOKEN_PREFIX)).toBe(true);
    expect(first.tokenPrefix).toBe(first.rawToken.slice(0, MCP_TOKEN_PREFIX.length + 6));
    expect(first.tokenHash).toBe(hashMcpToken(first.rawToken));
    expect(first.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(first.rawToken).not.toBe(second.rawToken);
    expect(first.tokenHash).not.toBe(second.tokenHash);
  });

  it("extracts bearer tokens case-insensitively and rejects invalid headers", () => {
    const req1 = new Request("https://hkn.eecs.umich.edu/api/mcp", {
      headers: { Authorization: "Bearer hkn_mcp_abc123" },
    });
    expect(extractBearerToken(req1)).toBe("hkn_mcp_abc123");

    const req2 = new Request("https://hkn.eecs.umich.edu/api/mcp", {
      headers: { authorization: "bearer   hkn_mcp_xyz789  " },
    });
    expect(extractBearerToken(req2)).toBe("hkn_mcp_xyz789");

    const reqBasic = new Request("https://hkn.eecs.umich.edu/api/mcp", {
      headers: { Authorization: "Basic dXNlcjpwYXNz" },
    });
    expect(extractBearerToken(reqBasic)).toBeNull();

    const reqMissing = new Request("https://hkn.eecs.umich.edu/api/mcp");
    expect(extractBearerToken(reqMissing)).toBeNull();

    const reqEmpty = new Request("https://hkn.eecs.umich.edu/api/mcp", {
      headers: { Authorization: "Bearer    " },
    });
    expect(extractBearerToken(reqEmpty)).toBeNull();
  });
});

describe("MCP rate limiter", () => {
  beforeEach(() => {
    resetMcpRateLimitsForTests();
  });

  it("allows up to 120 requests per 60s window and resets after window slides", () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 120; i++) {
      expect(checkMcpRateLimit("tok-a", t0 + i * 10)).toEqual({ allowed: true });
    }

    const blocked = checkMcpRateLimit("tok-a", t0 + 1500);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(1);

    // Other tokens remain independent
    expect(checkMcpRateLimit("tok-b", t0 + 1500)).toEqual({ allowed: true });

    // After 60 seconds have passed, requests are allowed again
    expect(checkMcpRateLimit("tok-a", t0 + 60_001)).toEqual({ allowed: true });
  });
});

describe("withMcpTool & result helpers", () => {
  it("formats mcpOk and mcpError results", () => {
    expect(mcpOk({ count: 2 })).toEqual({
      content: [{ type: "text", text: JSON.stringify({ count: 2 }, null, 2) }],
    });
    expect(mcpError("Boom")).toEqual({
      isError: true,
      content: [{ type: "text", text: "Boom" }],
    });
  });

  it("denies write tools for read-only tokens and logs denied audit entry", async () => {
    const { ctx, mockDb } = makeContext({ accessMode: "read" });
    const handler = vi.fn(async () => ({ data: { ok: true } }));

    const tool = withMcpTool(
      ctx,
      { name: "events_rsvp", isWrite: true },
      handler
    );

    const res = await tool({ shiftId: "s-1" });
    expect(res.isError).toBe(true);
    expect(handler).not.toHaveBeenCalled();
    expect(mockDb.from).toHaveBeenCalledWith("mcp_audit_logs");
    expect(mockDb.inserted[0]).toMatchObject({
      token_id: "tok-1",
      profile_id: "prof-1",
      tool_name: "events_rsvp",
      is_write: true,
      status: "denied",
    });
  });

  it("denies tools when checkPermission returns false and logs denied entry", async () => {
    const { ctx, mockDb } = makeContext({
      accessMode: "read_write",
      profile: makeProfile({ is_officer: false, is_admin: false }),
    });
    const handler = vi.fn(async () => ({ data: { ok: true } }));

    const tool = withMcpTool(
      ctx,
      {
        name: "roster_list",
        isWrite: false,
        checkPermission: (p) => p.is_officer || p.is_admin,
        permissionMessage: "Officers only.",
      },
      handler
    );

    const res = await tool({});
    expect(res.isError).toBe(true);
    expect(res.content[0]).toEqual({ type: "text", text: "Officers only." });
    expect(handler).not.toHaveBeenCalled();
    expect(mockDb.inserted[0]).toMatchObject({
      tool_name: "roster_list",
      is_write: false,
      status: "denied",
    });
  });

  it("runs happy-path handler and logs ok audit entry", async () => {
    const { ctx, mockDb } = makeContext({ accessMode: "read_write" });
    const tool = withMcpTool(
      ctx,
      { name: "events_rsvp", isWrite: true },
      async (input: { shiftId: string }) => ({
        data: { shiftId: input.shiftId, rsvpStatus: "registered" },
        summary: `RSVP'd for ${input.shiftId}`,
      })
    );

    const res = await tool({ shiftId: "shift-42" });
    expect(res.isError).toBeUndefined();
    expect(res.content[0]).toEqual({
      type: "text",
      text: JSON.stringify({ shiftId: "shift-42", rsvpStatus: "registered" }, null, 2),
    });
    expect(mockDb.inserted[0]).toMatchObject({
      token_id: "tok-1",
      profile_id: "prof-1",
      tool_name: "events_rsvp",
      is_write: true,
      status: "ok",
      summary: "RSVP'd for shift-42",
    });
    expect(typeof mockDb.inserted[0].duration_ms).toBe("number");
  });

  it("catches handler errors, returns isError, and logs error audit entry", async () => {
    const { ctx, mockDb } = makeContext({ accessMode: "read" });
    const tool = withMcpTool(
      ctx,
      { name: "events_list", isWrite: false },
      async () => {
        throw new Error("DB timeout");
      }
    );

    const res = await tool({});
    expect(res.isError).toBe(true);
    expect(res.content[0]).toEqual({ type: "text", text: "DB timeout" });
    expect(mockDb.inserted[0]).toMatchObject({
      tool_name: "events_list",
      is_write: false,
      status: "error",
      summary: "DB timeout",
    });
  });
});
