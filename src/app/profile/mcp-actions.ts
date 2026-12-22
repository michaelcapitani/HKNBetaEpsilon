"use server";

import { revalidatePath } from "next/cache";
import {
  createServerSupabaseClient,
  getRealCurrentProfile,
} from "@/lib/supabase/server";
import { isHknMember } from "@/lib/auth/policy";
import { generateMcpToken, type McpAccessMode } from "@/lib/mcp/auth";

export interface McpTokenSummary {
  id: string;
  name: string;
  token_prefix: string;
  access_mode: McpAccessMode;
  expires_at: string | null;
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface McpAuditSummary {
  id: string;
  tool_name: string;
  is_write: boolean;
  status: "ok" | "error" | "denied";
  summary: string | null;
  duration_ms: number | null;
  created_at: string;
}

const TOKEN_SUMMARY_COLUMNS =
  "id, name, token_prefix, access_mode, expires_at, last_used_at, revoked_at, created_at";

const MAX_ACTIVE_TOKENS = 10;
const ALLOWED_EXPIRY_DAYS = new Set([30, 90, 365]);

export async function createMcpTokenAction(input: {
  name: string;
  accessMode: McpAccessMode;
  expiresInDays: number | null;
}): Promise<{
  ok: boolean;
  message: string;
  rawToken?: string;
  token?: McpTokenSummary;
}> {
  const profile = await getRealCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sign in required." };
  }
  if (!isHknMember(profile)) {
    return {
      ok: false,
      message: "MCP access tokens are restricted to IEEE-HKN members.",
    };
  }

  const name = String(input.name ?? "").trim();
  if (name.length < 1 || name.length > 80) {
    return {
      ok: false,
      message: "Enter a token label between 1 and 80 characters.",
    };
  }

  if (input.accessMode !== "read" && input.accessMode !== "read_write") {
    return {
      ok: false,
      message: "Select a valid access mode (Read-Only or Read-Write).",
    };
  }

  const expiresInDays =
    input.expiresInDays === null
      ? null
      : Number.isFinite(input.expiresInDays) &&
          ALLOWED_EXPIRY_DAYS.has(input.expiresInDays)
        ? input.expiresInDays
        : 90;

  const expiresAt =
    expiresInDays === null
      ? null
      : new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000).toISOString();

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase is not configured." };
  }

  const { count, error: countError } = await supabase
    .from("mcp_tokens")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", profile.id)
    .is("revoked_at", null);

  if (countError) {
    return {
      ok: false,
      message: `Could not check existing tokens: ${countError.message}`,
    };
  }

  if ((count ?? 0) >= MAX_ACTIVE_TOKENS) {
    return {
      ok: false,
      message: `You can have at most ${MAX_ACTIVE_TOKENS} active MCP tokens. Revoke an unused token first.`,
    };
  }

  const { rawToken, tokenPrefix, tokenHash } = generateMcpToken();

  const { data: inserted, error: insertError } = await supabase
    .from("mcp_tokens")
    .insert({
      profile_id: profile.id,
      name,
      token_prefix: tokenPrefix,
      token_hash: tokenHash,
      access_mode: input.accessMode,
      expires_at: expiresAt,
    })
    .select(TOKEN_SUMMARY_COLUMNS)
    .single<McpTokenSummary>();

  if (insertError || !inserted) {
    return {
      ok: false,
      message: `Could not create token: ${insertError?.message ?? "Unknown error."}`,
    };
  }

  revalidatePath("/profile");
  return {
    ok: true,
    message:
      "Token created. Copy it now — for security, it will never be shown again.",
    rawToken,
    token: inserted,
  };
}

export async function revokeMcpTokenAction(
  tokenId: string
): Promise<{ ok: boolean; message: string }> {
  const profile = await getRealCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sign in required." };
  }

  const id = String(tokenId ?? "").trim();
  if (!id) {
    return { ok: false, message: "Invalid token ID." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase is not configured." };
  }

  const { data: updated, error } = await supabase
    .from("mcp_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .eq("profile_id", profile.id)
    .is("revoked_at", null)
    .select("id")
    .maybeSingle();

  if (error) {
    return { ok: false, message: `Could not revoke token: ${error.message}` };
  }

  if (!updated) {
    return {
      ok: false,
      message: "Token was not found or has already been revoked.",
    };
  }

  revalidatePath("/profile");
  return { ok: true, message: "MCP token revoked." };
}
