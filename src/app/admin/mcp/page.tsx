import { redirect } from "next/navigation";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import {
  createServerSupabaseClient,
  getCurrentProfile,
} from "@/lib/supabase/server";
import { HairlineSection } from "@/components/ui/hairline-section";
import {
  McpLogsClient,
  type AdminMcpLogRow,
} from "@/components/admin/mcp-logs-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "MCP Activity Log · Officer Console",
};

interface JoinedProfile {
  full_name: string | null;
  email: string | null;
  uniqname: string | null;
  is_admin: boolean | null;
  is_advisor: boolean | null;
  is_officer: boolean | null;
  officer_title: string | null;
  membership_status: string | null;
}

interface JoinedToken {
  name: string | null;
  token_prefix: string | null;
}

interface RawMcpAuditLogRow {
  id: string;
  tool_name: string;
  is_write: boolean;
  status: string;
  summary: string | null;
  duration_ms: number | null;
  created_at: string;
  profiles: JoinedProfile | JoinedProfile[] | null;
  mcp_tokens: JoinedToken | JoinedToken[] | null;
}

function deriveRoleLabel(p: JoinedProfile | null): string {
  if (!p) return "Member";
  if (p.is_admin) return "Admin";
  if (p.is_advisor) return "Advisor";
  if (p.is_officer) return p.officer_title?.trim() || "Officer";
  switch (p.membership_status) {
    case "active_member":
      return "Active";
    case "electee":
      return "Electee";
    case "inactive_member":
      return "Inactive";
    case "alumni":
      return "Alumni";
    default:
      return "Member";
  }
}

function normalizeStatus(status: string): AdminMcpLogRow["status"] {
  if (status === "error" || status === "denied") return status;
  return "ok";
}

function isMissingTableError(error: { code?: string; message?: string }): boolean {
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table")
  );
}

export default async function AdminMcpLogsPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login?next=/admin/mcp");
  }
  if (!profile.is_admin && !profile.is_advisor && !profile.is_officer) {
    redirect("/admin");
  }

  const supabase =
    createServiceRoleClient() ?? (await createServerSupabaseClient());

  let loadErrorMessage: string | null = null;
  let tableUnavailable = false;
  let rows: AdminMcpLogRow[] = [];

  if (supabase) {
    const { data, error } = await supabase
      .from("mcp_audit_logs")
      .select(
        `
        id,
        tool_name,
        is_write,
        status,
        summary,
        duration_ms,
        created_at,
        profiles (
          full_name,
          email,
          uniqname,
          is_admin,
          is_advisor,
          is_officer,
          officer_title,
          membership_status
        ),
        mcp_tokens (
          name,
          token_prefix
        )
      `
      )
      .order("created_at", { ascending: false })
      .limit(250);

    if (error) {
      if (isMissingTableError(error)) {
        tableUnavailable = true;
      } else {
        console.error("[admin/mcp] load error:", error);
        loadErrorMessage = error.message;
      }
    } else {
      rows = ((data ?? []) as RawMcpAuditLogRow[]).map((item) => {
        const joinedProfile = Array.isArray(item.profiles)
          ? (item.profiles[0] ?? null)
          : item.profiles;
        const joinedToken = Array.isArray(item.mcp_tokens)
          ? (item.mcp_tokens[0] ?? null)
          : item.mcp_tokens;

        return {
          id: item.id,
          tool_name: item.tool_name,
          is_write: Boolean(item.is_write),
          status: normalizeStatus(item.status),
          summary: item.summary,
          duration_ms: item.duration_ms,
          created_at: item.created_at,
          user_name: joinedProfile?.full_name ?? null,
          user_email: joinedProfile?.email ?? null,
          user_uniqname: joinedProfile?.uniqname ?? null,
          user_role_label: deriveRoleLabel(joinedProfile),
          token_name: joinedToken?.name ?? null,
          token_prefix: joinedToken?.token_prefix ?? null,
        };
      });
    }
  }

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto flex w-full max-w-[1680px] flex-wrap items-end justify-between gap-4 px-4 py-10 sm:px-6 lg:px-10">
          <div className="space-y-2">
            <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
              Officer Console · Model Context Protocol
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
              MCP Activity Log
            </h1>
            <p className="max-w-2xl text-sm text-slate-200">
              Audit trail of the latest 250 IEEE-HKN MCP tool invocations across
              member and officer personal access tokens.
            </p>
          </div>
          <div className="font-tech text-xs font-bold uppercase tracking-wider text-[#FFC72C] tabular-nums">
            {rows.length} Recent Call{rows.length === 1 ? "" : "s"}
          </div>
        </div>
      </section>

      <HairlineSection
        eyebrow="Model Context Protocol"
        eyebrowTone="blue"
        title="MCP Activity Log"
      >
        <div className="space-y-6">
          {tableUnavailable && (
            <div
              role="status"
              className="border-l-4 px-4 py-3 text-sm"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--brand-gold)",
                color: "var(--text-primary)",
              }}
            >
              The <code className="font-tech">mcp_audit_logs</code> table is not
              available yet. Apply the latest Supabase migration to enable MCP
              activity logging.
            </div>
          )}

          {loadErrorMessage && (
            <div
              role="alert"
              className="border-l-4 px-4 py-3 text-sm"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--brand-scarlet)",
                color: "var(--text-primary)",
              }}
            >
              Unable to load MCP activity logs: {loadErrorMessage}
            </div>
          )}

          <McpLogsClient logs={rows} />
        </div>
      </HairlineSection>
    </div>
  );
}
