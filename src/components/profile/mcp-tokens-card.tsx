"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  KeyRound,
  ShieldAlert,
  Terminal,
  Trash2,
  XCircle,
} from "lucide-react";
import type { McpAccessMode } from "@/lib/mcp/auth";
import {
  createMcpTokenAction,
  revokeMcpTokenAction,
  type McpAuditSummary,
  type McpTokenSummary,
} from "@/app/profile/mcp-actions";
import { StatusLabel } from "@/components/ui/status-label";

interface McpTokensCardProps {
  initialTokens: McpTokenSummary[];
  recentLogs: McpAuditSummary[];
  mcpEndpointUrl: string;
  isOfficer: boolean;
}

type ClientSnippetKey = "claude" | "cursor" | "antigravity" | "vscode";

const CLIENT_TABS: Array<{ key: ClientSnippetKey; label: string; fileHint: string }> = [
  {
    key: "claude",
    label: "Claude Desktop",
    fileHint: "claude_desktop_config.json (via mcp-remote)",
  },
  {
    key: "cursor",
    label: "Cursor",
    fileHint: "~/.cursor/mcp.json",
  },
  {
    key: "antigravity",
    label: "Antigravity",
    fileHint: "~/.gemini/antigravity/mcp_config.json",
  },
  {
    key: "vscode",
    label: "VS Code",
    fileHint: ".vscode/mcp.json",
  },
];

const EXPIRATION_OPTIONS: Array<{ label: string; value: string; days: number | null }> = [
  { label: "30 days", value: "30", days: 30 },
  { label: "90 days (recommended)", value: "90", days: 90 },
  { label: "1 year", value: "365", days: 365 },
  { label: "Never", value: "never", days: null },
];

function buildSnippetJson(
  client: ClientSnippetKey,
  endpointUrl: string,
  tokenValue: string
): string {
  const bearer = `Bearer ${tokenValue}`;
  switch (client) {
    case "claude":
      return JSON.stringify(
        {
          mcpServers: {
            "ieee-hkn": {
              command: "npx",
              args: [
                "-y",
                "mcp-remote",
                endpointUrl,
                "--header",
                `Authorization: ${bearer}`,
              ],
            },
          },
        },
        null,
        2
      );
    case "cursor":
      return JSON.stringify(
        {
          mcpServers: {
            "ieee-hkn": {
              url: endpointUrl,
              headers: {
                Authorization: bearer,
              },
            },
          },
        },
        null,
        2
      );
    case "antigravity":
      return JSON.stringify(
        {
          mcpServers: {
            "ieee-hkn": {
              serverUrl: endpointUrl,
              headers: {
                Authorization: bearer,
              },
            },
          },
        },
        null,
        2
      );
    case "vscode":
      return JSON.stringify(
        {
          servers: {
            "ieee-hkn": {
              type: "http",
              url: endpointUrl,
              headers: {
                Authorization: bearer,
              },
            },
          },
        },
        null,
        2
      );
  }
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function isExpired(token: McpTokenSummary): boolean {
  return Boolean(
    token.expires_at && Date.parse(token.expires_at) <= Date.now()
  );
}

export function McpTokensCard({
  initialTokens,
  recentLogs,
  mcpEndpointUrl,
  isOfficer,
}: McpTokensCardProps) {
  const router = useRouter();
  const [tokens, setTokens] = React.useState<McpTokenSummary[]>(initialTokens);
  const [name, setName] = React.useState("");
  const [accessMode, setAccessMode] = React.useState<McpAccessMode>("read");
  const [expiryValue, setExpiryValue] = React.useState("90");
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [revealedToken, setRevealedToken] = React.useState<string | null>(null);
  const [copiedField, setCopiedField] = React.useState<
    "token" | "snippet" | null
  >(null);
  const [snippetClient, setSnippetClient] =
    React.useState<ClientSnippetKey>("claude");
  const [confirmRevokeId, setConfirmRevokeId] = React.useState<string | null>(
    null
  );
  const [revokingId, setRevokingId] = React.useState<string | null>(null);
  const [logsExpanded, setLogsExpanded] = React.useState(true);
  const [isPending, startTransition] = React.useTransition();

  React.useEffect(() => {
    setTokens(initialTokens);
  }, [initialTokens]);

  const activeTokens = tokens.filter((t) => !t.revoked_at && !isExpired(t));
  const inactiveTokens = tokens.filter((t) => t.revoked_at || isExpired(t));
  const snippetToken = revealedToken ?? "YOUR_HKN_MCP_TOKEN";
  const snippetJson = buildSnippetJson(
    snippetClient,
    mcpEndpointUrl,
    snippetToken
  );
  const activeClientMeta =
    CLIENT_TABS.find((t) => t.key === snippetClient) ?? CLIENT_TABS[0];

  async function copyText(text: string, field: "token" | "snippet") {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 2000);
    } catch {
      setBanner({
        ok: false,
        message: "Could not copy to clipboard. Please copy manually.",
      });
    }
  }

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBanner(null);
    const chosen =
      EXPIRATION_OPTIONS.find((opt) => opt.value === expiryValue) ??
      EXPIRATION_OPTIONS[1];

    startTransition(async () => {
      const res = await createMcpTokenAction({
        name,
        accessMode,
        expiresInDays: chosen.days,
      });
      setBanner({ ok: res.ok, message: res.message });
      if (res.ok && res.token && res.rawToken) {
        setRevealedToken(res.rawToken);
        setTokens((prev) => [res.token!, ...prev]);
        setName("");
        router.refresh();
      }
    });
  }

  function handleRevoke(tokenId: string) {
    setBanner(null);
    setRevokingId(tokenId);
    startTransition(async () => {
      const res = await revokeMcpTokenAction(tokenId);
      setBanner({ ok: res.ok, message: res.message });
      if (res.ok) {
        const nowIso = new Date().toISOString();
        setTokens((prev) =>
          prev.map((t) =>
            t.id === tokenId ? { ...t, revoked_at: nowIso } : t
          )
        );
        setConfirmRevokeId(null);
        router.refresh();
      }
      setRevokingId(null);
    });
  }

  return (
    <div className="space-y-8 min-w-0">
      {/* Intro & Live Endpoint */}
      <div
        className="border p-5 space-y-3"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-tech text-xs font-bold uppercase tracking-wider">
            IEEE-HKN Beta Epsilon MCP Server
          </div>
          <StatusLabel
            tone={activeTokens.length > 0 ? "approved" : "neutral"}
            label={`${activeTokens.length} Active / 10 Max`}
          />
        </div>
        <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          Connect AI clients such as Claude Desktop, Cursor, Antigravity, or VS
          Code to the IEEE-HKN Beta Epsilon portal using a personal bearer token.
          Every tool call is authenticated against your live IEEE-HKN account
          and capped by your current membership and officer permissions.
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span
            className="font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Endpoint:
          </span>
          <code
            className="break-all border px-2 py-1 font-tech text-xs"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
              color: "var(--brand-ieee-blue)",
            }}
          >
            {mcpEndpointUrl}
          </code>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          role="status"
          className="flex items-center gap-2 border-l-4 px-4 py-3 text-xs"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: banner.ok
              ? "var(--status-approved)"
              : "var(--brand-scarlet)",
          }}
        >
          {banner.ok ? (
            <CheckCircle2
              className="h-4 w-4 shrink-0"
              style={{ color: "var(--status-approved)" }}
              aria-hidden="true"
            />
          ) : (
            <XCircle
              className="h-4 w-4 shrink-0"
              style={{ color: "var(--brand-scarlet)" }}
              aria-hidden="true"
            />
          )}
          <span>{banner.message}</span>
        </div>
      )}

      {/* One-Time Token Reveal Banner */}
      {revealedToken && (
        <div
          role="alert"
          className="border-2 p-5 space-y-3"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--brand-gold)",
          }}
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert
              className="h-5 w-5 shrink-0 mt-0.5"
              style={{ color: "var(--brand-gold-ink)" }}
              aria-hidden="true"
            />
            <div className="space-y-1 min-w-0">
              <div
                className="font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--brand-gold-ink)" }}
              >
                Copy Your New IEEE-HKN MCP Token Now
              </div>
              <p
                className="text-xs leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                This secret is shown only once and cannot be retrieved after you
                leave or refresh this page. It has been pre-filled into the
                setup snippets below.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
            <code
              className="flex-1 break-all border px-3 py-3 font-tech text-xs select-all"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            >
              {revealedToken}
            </code>
            <button
              type="button"
              onClick={() => copyText(revealedToken, "token")}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
            >
              {copiedField === "token" ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>Copy Token</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Create Token Form */}
      <form
        onSubmit={handleCreate}
        className="border p-5 sm:p-6 space-y-5"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="flex items-center gap-2">
          <KeyRound
            className="h-4 w-4 shrink-0"
            style={{ color: "var(--brand-ieee-blue)" }}
            aria-hidden="true"
          />
          <h3 className="font-tech text-xs font-bold uppercase tracking-wider">
            Generate Personal Access Token
          </h3>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="mcp-token-name"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              Token Label *
            </label>
            <input
              id="mcp-token-name"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Laptop — Claude Desktop"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="mcp-token-expiry"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              Expiration
            </label>
            <div className="relative">
              <select
                id="mcp-token-expiry"
                value={expiryValue}
                onChange={(e) => setExpiryValue(e.target.value)}
                className="min-h-[44px] w-full appearance-none border px-3 pr-10 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              >
                {EXPIRATION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        <fieldset className="space-y-2">
          <legend
            className="font-tech text-xs font-bold uppercase"
            style={{ color: "var(--text-muted)" }}
          >
            Access Scope
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label
              className="flex min-h-[44px] cursor-pointer items-start gap-3 border p-3.5 transition-colors"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor:
                  accessMode === "read"
                    ? "var(--brand-ieee-blue)"
                    : "var(--border-rule)",
              }}
            >
              <input
                type="radio"
                name="mcp-access-mode"
                value="read"
                checked={accessMode === "read"}
                onChange={() => setAccessMode("read")}
                className="mt-1 h-4 w-4 shrink-0"
              />
              <span className="space-y-0.5 text-xs">
                <strong className="block font-ui text-sm">Read-Only</strong>
                <span style={{ color: "var(--text-secondary)" }}>
                  Query events, tutoring schedules, standing, and directory
                  records without making changes.
                </span>
              </span>
            </label>

            <label
              className="flex min-h-[44px] cursor-pointer items-start gap-3 border p-3.5 transition-colors"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor:
                  accessMode === "read_write"
                    ? "var(--brand-gold)"
                    : "var(--border-rule)",
              }}
            >
              <input
                type="radio"
                name="mcp-access-mode"
                value="read_write"
                checked={accessMode === "read_write"}
                onChange={() => setAccessMode("read_write")}
                className="mt-1 h-4 w-4 shrink-0"
              />
              <span className="space-y-0.5 text-xs">
                <strong className="block font-ui text-sm">Read-Write</strong>
                <span style={{ color: "var(--text-secondary)" }}>
                  Also allows actions such as RSVPing to shifts or running
                  permitted workflows. Always capped by your live IEEE-HKN role
                  {isOfficer ? " and officer flags" : " permissions"}.
                </span>
              </span>
            </label>
          </div>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            Tokens never grant privileges beyond your live IEEE-HKN membership
            status or officer flags. Removing a role immediately restricts
            existing tokens.
          </p>
        </fieldset>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
        >
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          <span>{isPending ? "Generating..." : "Generate Token"}</span>
        </button>
      </form>

      {/* Client Setup Snippets */}
      <div
        className="border p-5 sm:p-6 space-y-4 min-w-0"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Terminal
              className="h-4 w-4 shrink-0"
              style={{ color: "var(--brand-ieee-blue)" }}
              aria-hidden="true"
            />
            <h3 className="font-tech text-xs font-bold uppercase tracking-wider">
              AI Client Configuration Snippets
            </h3>
          </div>
          <span className="font-tech text-xs break-all" style={{ color: "var(--text-muted)" }}>
            {activeClientMeta.fileHint}
          </span>
        </div>

        <div
          role="tablist"
          aria-label="MCP client configuration examples"
          className="flex flex-wrap gap-2 border-b"
          style={{ borderColor: "var(--border-rule)" }}
        >
          {CLIENT_TABS.map((client) => {
            const active = snippetClient === client.key;
            return (
              <button
                key={client.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSnippetClient(client.key)}
                className="-mb-px inline-flex min-h-[44px] items-center border-b-2 px-3 font-ui text-xs font-semibold transition-colors hover:opacity-80"
                style={{
                  borderColor: active ? "var(--brand-gold)" : "transparent",
                  color: active ? "var(--text-primary)" : "var(--text-muted)",
                }}
              >
                {client.label}
              </button>
            );
          })}
        </div>

        <div className="space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              {revealedToken ? (
                <>Pre-filled with your newly created token.</>
              ) : (
                <>
                  Replace <code>YOUR_HKN_MCP_TOKEN</code> with your personal
                  access token.
                </>
              )}
            </p>
            <button
              type="button"
              onClick={() => copyText(snippetJson, "snippet")}
              className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-ui text-xs font-bold uppercase tracking-wider hover:opacity-80"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
                color: "var(--brand-ieee-blue)",
              }}
            >
              {copiedField === "snippet" ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Config</span>
                </>
              )}
            </button>
          </div>

          <pre
            className="max-w-full overflow-x-auto border p-4 font-tech text-xs leading-relaxed"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
              color: "var(--text-primary)",
            }}
          >
            <code>{snippetJson}</code>
          </pre>
        </div>
      </div>

      {/* Token List */}
      <div className="space-y-4">
        <h3 className="font-tech text-xs font-bold uppercase tracking-wider tabular-nums">
          Your MCP Tokens ({tokens.length})
        </h3>

        {tokens.length === 0 ? (
          <div
            className="border p-5 text-xs"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-muted)",
            }}
          >
            No IEEE-HKN MCP tokens created yet. Generate one above to connect an
            AI client.
          </div>
        ) : (
          <div className="space-y-3">
            {[...activeTokens, ...inactiveTokens].map((token) => {
              const revoked = Boolean(token.revoked_at);
              const expired = !revoked && isExpired(token);
              const isInactive = revoked || expired;
              const confirming = confirmRevokeId === token.id;
              const isBusy = revokingId === token.id;

              return (
                <div
                  key={token.id}
                  className="border p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
                  style={{
                    borderColor: "var(--border-rule)",
                    backgroundColor: "var(--bg-surface)",
                    opacity: isInactive ? 0.72 : 1,
                  }}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-ui text-sm font-semibold break-words">
                        {token.name}
                      </span>
                      <code
                        className="border px-1.5 py-0.5 font-tech text-xs break-all"
                        style={{
                          backgroundColor: "var(--bg-canvas)",
                          borderColor: "var(--border-rule)",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {token.token_prefix}...
                      </code>
                      <StatusLabel
                        tone={
                          token.access_mode === "read_write" ? "pending" : "info"
                        }
                        label={
                          token.access_mode === "read_write"
                            ? "Read-Write"
                            : "Read-Only"
                        }
                      />
                      {revoked && <StatusLabel tone="alert" label="Revoked" />}
                      {expired && <StatusLabel tone="neutral" label="Expired" />}
                    </div>

                    <div
                      className="flex flex-wrap gap-x-4 gap-y-1 font-tech text-xs tabular-nums"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <span>Created: {formatTimestamp(token.created_at)}</span>
                      <span>
                        Last used:{" "}
                        {token.last_used_at
                          ? formatTimestamp(token.last_used_at)
                          : "Never"}
                      </span>
                      <span>
                        Expires:{" "}
                        {token.expires_at
                          ? formatTimestamp(token.expires_at)
                          : "Never"}
                      </span>
                    </div>
                  </div>

                  {!isInactive && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {confirming ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRevoke(token.id)}
                            className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-ui text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
                            style={{
                              backgroundColor: "var(--brand-scarlet)",
                              borderColor: "var(--brand-scarlet)",
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isBusy ? "Revoking..." : "Confirm"}</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmRevokeId(null)}
                            className="inline-flex min-h-[44px] items-center border px-3 font-ui text-xs font-bold uppercase tracking-wider"
                            style={{
                              borderColor: "var(--border-rule)",
                              backgroundColor: "var(--bg-canvas)",
                              color: "var(--text-primary)",
                            }}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => setConfirmRevokeId(token.id)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-ui text-xs font-bold uppercase tracking-wider disabled:opacity-50"
                          style={{
                            borderColor: "var(--brand-scarlet)",
                            color: "var(--brand-scarlet)",
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Revoke</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent MCP Activity */}
      <div className="space-y-3 border-t pt-6" style={{ borderColor: "var(--border-rule)" }}>
        <button
          type="button"
          onClick={() => setLogsExpanded((prev) => !prev)}
          aria-expanded={logsExpanded}
          className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left"
        >
          <span className="font-tech text-xs font-bold uppercase tracking-wider tabular-nums">
            Recent MCP Activity ({recentLogs.length})
          </span>
          {logsExpanded ? (
            <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
        </button>

        {logsExpanded && (
          <>
            {recentLogs.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                No MCP tool invocations recorded yet.
              </p>
            ) : (
              <div
                className="divide-y border"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-surface)",
                }}
              >
                {recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col gap-1.5 p-3.5 text-xs md:flex-row md:items-center md:justify-between"
                    style={{ borderColor: "var(--border-rule)" }}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="font-tech font-bold break-all">
                          {log.tool_name}
                        </code>
                        <span
                          className="border px-1.5 py-0.5 font-tech text-xs font-bold uppercase"
                          style={{
                            borderColor: "var(--border-rule)",
                            color: log.is_write
                              ? "var(--brand-gold-ink)"
                              : "var(--brand-ieee-blue)",
                          }}
                        >
                          {log.is_write ? "Write" : "Read"}
                        </span>
                        <StatusLabel
                          tone={
                            log.status === "ok"
                              ? "approved"
                              : log.status === "denied"
                                ? "pending"
                                : "alert"
                          }
                          label={log.status}
                        />
                      </div>
                      {log.summary && (
                        <p
                          className="text-xs break-words"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {log.summary}
                        </p>
                      )}
                    </div>

                    <div
                      className="flex flex-wrap items-center gap-3 shrink-0 font-tech text-xs tabular-nums"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {log.duration_ms !== null && (
                        <span>{log.duration_ms} ms</span>
                      )}
                      <span>{formatTimestamp(log.created_at)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
