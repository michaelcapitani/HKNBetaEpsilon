import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { UserProfile } from "@/lib/auth/policy";
import type { McpAccessMode } from "./auth";

export interface McpRequestContext {
  tokenId: string;
  tokenName: string;
  accessMode: McpAccessMode;
  profile: UserProfile;
  supabase: SupabaseClient;
}

export interface McpAuditLogEntry {
  toolName: string;
  isWrite: boolean;
  status: "ok" | "error" | "denied";
  summary?: string | null;
  durationMs?: number | null;
}

export interface McpToolMeta {
  name: string;
  isWrite: boolean;
  checkPermission?: (profile: UserProfile) => boolean;
  permissionMessage?: string;
}

export function mcpOk(data: unknown, summary?: string): CallToolResult {
  void summary;
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

export function mcpError(message: string): CallToolResult {
  return {
    isError: true,
    content: [
      {
        type: "text",
        text: message,
      },
    ],
  };
}

export async function recordMcpAuditLog(
  ctx: McpRequestContext,
  entry: McpAuditLogEntry
): Promise<void> {
  try {
    const truncatedSummary = entry.summary
      ? entry.summary.slice(0, 500)
      : null;

    await ctx.supabase.from("mcp_audit_logs").insert({
      token_id: ctx.tokenId,
      profile_id: ctx.profile.id,
      tool_name: entry.toolName,
      is_write: entry.isWrite,
      status: entry.status,
      summary: truncatedSummary,
      duration_ms:
        typeof entry.durationMs === "number"
          ? Math.max(0, Math.round(entry.durationMs))
          : null,
    });
  } catch {
    // Audit logging is best-effort and must never break tool responses.
  }
}

export function withMcpTool<TInput>(
  ctx: McpRequestContext,
  meta: McpToolMeta,
  handler: (input: TInput) => Promise<{ data: unknown; summary?: string }>
): (input: TInput) => Promise<CallToolResult> {
  return async (input: TInput): Promise<CallToolResult> => {
    const startedAt = Date.now();

    if (meta.isWrite && ctx.accessMode !== "read_write") {
      const msg =
        "This MCP token is read-only. Create a read_write token in /profile to perform write operations.";
      await recordMcpAuditLog(ctx, {
        toolName: meta.name,
        isWrite: true,
        status: "denied",
        summary: "Denied: read-only token",
        durationMs: Date.now() - startedAt,
      });
      return mcpError(msg);
    }

    if (meta.checkPermission && !meta.checkPermission(ctx.profile)) {
      const msg =
        meta.permissionMessage ??
        "You do not have permission to perform this action.";
      await recordMcpAuditLog(ctx, {
        toolName: meta.name,
        isWrite: meta.isWrite,
        status: "denied",
        summary: `Denied: ${msg}`,
        durationMs: Date.now() - startedAt,
      });
      return mcpError(msg);
    }

    try {
      const result = await handler(input);
      await recordMcpAuditLog(ctx, {
        toolName: meta.name,
        isWrite: meta.isWrite,
        status: "ok",
        summary: result.summary ?? null,
        durationMs: Date.now() - startedAt,
      });
      return mcpOk(result.data, result.summary);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unexpected tool execution error";
      await recordMcpAuditLog(ctx, {
        toolName: meta.name,
        isWrite: meta.isWrite,
        status: "error",
        summary: message,
        durationMs: Date.now() - startedAt,
      });
      return mcpError(message);
    }
  };
}
