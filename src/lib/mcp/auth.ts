import { createHash, randomBytes } from "node:crypto";
import { isHknMember, type UserProfile } from "@/lib/auth/policy";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import type { McpRequestContext } from "./context";

export const MCP_TOKEN_PREFIX = "hkn_mcp_";

export type McpAccessMode = "read" | "read_write";

const USER_PROFILE_COLUMNS =
  "id, auth_user_id, email, uniqname, full_name, avatar_url, membership_status, academic_stage, electee_level, is_officer, officer_title, officer_description, is_advisor, is_admin, can_create_events, can_approve_any_attendance, can_edit_content, can_manage_members, can_manage_elections, can_manage_resumes, can_manage_db_cafe, open_to_contact, contact_visibility, contact_topics, contact_methods, profile_completed, major, grad_term, initiation_term, bio, interests, eecs_courses_taken, eecs_special_topics, non_eecs_courses, tutoring_courses, ieee_member_number, gcal_auto_sync, linkedin_url, github_url, website_url";

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 120;
const RATE_LIMIT_MAX_BUCKETS = 10_000;

const rateLimitBuckets = new Map<string, number[]>();

export function hashMcpToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function generateMcpToken(): {
  rawToken: string;
  tokenPrefix: string;
  tokenHash: string;
} {
  const secret = randomBytes(32).toString("base64url");
  const rawToken = `${MCP_TOKEN_PREFIX}${secret}`;
  const tokenPrefix = rawToken.slice(0, MCP_TOKEN_PREFIX.length + 6);
  const tokenHash = hashMcpToken(rawToken);
  return { rawToken, tokenPrefix, tokenHash };
}

export function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header) return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1].trim();
  return token.length > 0 ? token : null;
}

export function checkMcpRateLimit(
  tokenId: string,
  now: number = Date.now()
): { allowed: boolean; retryAfterSec?: number } {
  const cutoff = now - RATE_LIMIT_WINDOW_MS;

  let timestamps = rateLimitBuckets.get(tokenId);
  if (timestamps) {
    // Prune timestamps outside the sliding window
    timestamps = timestamps.filter((t) => t > cutoff);
    if (timestamps.length === 0) {
      rateLimitBuckets.delete(tokenId);
    }
  } else {
    timestamps = [];
  }

  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitBuckets.set(tokenId, timestamps);
    const oldest = timestamps[0] ?? now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000)
    );
    return { allowed: false, retryAfterSec };
  }

  // Bound total tracked buckets to prevent unbounded memory growth
  if (!rateLimitBuckets.has(tokenId) && rateLimitBuckets.size >= RATE_LIMIT_MAX_BUCKETS) {
    for (const [key, list] of rateLimitBuckets) {
      const pruned = list.filter((t) => t > cutoff);
      if (pruned.length === 0) {
        rateLimitBuckets.delete(key);
      } else {
        rateLimitBuckets.set(key, pruned);
      }
    }
    if (rateLimitBuckets.size >= RATE_LIMIT_MAX_BUCKETS) {
      const oldestKey = rateLimitBuckets.keys().next().value;
      if (oldestKey !== undefined) {
        rateLimitBuckets.delete(oldestKey);
      }
    }
  }

  timestamps.push(now);
  rateLimitBuckets.set(tokenId, timestamps);
  return { allowed: true };
}

export function resetMcpRateLimitsForTests(): void {
  rateLimitBuckets.clear();
}

export type McpAuthResult =
  | { ok: true; context: McpRequestContext }
  | {
      ok: false;
      status: 401 | 403 | 429 | 503;
      error: string;
      retryAfterSec?: number;
    };

export async function authenticateMcpRequest(
  request: Request
): Promise<McpAuthResult> {
  const rawToken = extractBearerToken(request);
  if (!rawToken || !rawToken.startsWith(MCP_TOKEN_PREFIX)) {
    return {
      ok: false,
      status: 401,
      error: "Missing or malformed MCP bearer token.",
    };
  }

  const supabase = createServiceRoleClient();
  if (!supabase) {
    return {
      ok: false,
      status: 503,
      error: "MCP server database client is not configured.",
    };
  }

  const tokenHash = hashMcpToken(rawToken);
  const { data: tokenRow, error: tokenError } = await supabase
    .from("mcp_tokens")
    .select("id, profile_id, name, access_mode, expires_at, revoked_at")
    .eq("token_hash", tokenHash)
    .maybeSingle<{
      id: string;
      profile_id: string;
      name: string;
      access_mode: McpAccessMode;
      expires_at: string | null;
      revoked_at: string | null;
    }>();

  if (tokenError || !tokenRow) {
    return {
      ok: false,
      status: 401,
      error: "Invalid MCP token.",
    };
  }

  if (tokenRow.revoked_at) {
    return {
      ok: false,
      status: 401,
      error: "This MCP token has been revoked.",
    };
  }

  if (tokenRow.expires_at && Date.parse(tokenRow.expires_at) <= Date.now()) {
    return {
      ok: false,
      status: 401,
      error: "This MCP token has expired.",
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select(USER_PROFILE_COLUMNS)
    .eq("id", tokenRow.profile_id)
    .maybeSingle<UserProfile>();

  if (profileError || !profile) {
    return {
      ok: false,
      status: 401,
      error: "Associated member profile was not found.",
    };
  }

  if (!isHknMember(profile)) {
    return {
      ok: false,
      status: 403,
      error: "MCP access is restricted to IEEE-HKN members.",
    };
  }

  const rate = checkMcpRateLimit(tokenRow.id);
  if (!rate.allowed) {
    return {
      ok: false,
      status: 429,
      error: "MCP rate limit exceeded. Please retry shortly.",
      retryAfterSec: rate.retryAfterSec,
    };
  }

  // Best-effort last_used_at update; do not block the request.
  void supabase
    .from("mcp_tokens")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", tokenRow.id)
    .then(
      () => undefined,
      () => undefined
    );

  return {
    ok: true,
    context: {
      tokenId: tokenRow.id,
      tokenName: tokenRow.name,
      accessMode: tokenRow.access_mode === "read_write" ? "read_write" : "read",
      profile,
      supabase,
    },
  };
}
