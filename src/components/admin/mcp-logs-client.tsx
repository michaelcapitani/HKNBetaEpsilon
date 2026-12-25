"use client";

import * as React from "react";
import { ArrowDownWideNarrow, ChevronDown, Search, Terminal, X } from "lucide-react";
import { StatusLabel, type StatusTone } from "@/components/ui/status-label";

export interface AdminMcpLogRow {
  id: string;
  tool_name: string;
  is_write: boolean;
  status: "ok" | "error" | "denied";
  summary: string | null;
  duration_ms: number | null;
  created_at: string;
  user_name: string | null;
  user_email: string | null;
  user_uniqname: string | null;
  user_role_label: string;
  token_name: string | null;
  token_prefix: string | null;
}

type ModeFilter = "all" | "write" | "read";
type StatusFilter = "all" | "ok" | "error" | "denied";

const DETROIT_DATE_TIME_FORMAT = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Detroit",
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
  timeZoneName: "short",
});

function formatDetroitTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return DETROIT_DATE_TIME_FORMAT.format(date);
}

function getStatusMeta(status: AdminMcpLogRow["status"]): {
  tone: StatusTone;
  label: string;
} {
  switch (status) {
    case "ok":
      return { tone: "approved", label: "OK" };
    case "error":
      return { tone: "alert", label: "Error" };
    case "denied":
      return { tone: "pending", label: "Denied" };
  }
}

export function McpLogsClient({ logs }: { logs: AdminMcpLogRow[] }) {
  const [userQuery, setUserQuery] = React.useState("");
  const [actionQuery, setActionQuery] = React.useState("");
  const [selectedTool, setSelectedTool] = React.useState("all");
  const [modeFilter, setModeFilter] = React.useState<ModeFilter>("all");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all");

  const distinctTools = React.useMemo(() => {
    return Array.from(new Set(logs.map((row) => row.tool_name))).sort((a, b) =>
      a.localeCompare(b)
    );
  }, [logs]);

  const filteredLogs = React.useMemo(() => {
    const uq = userQuery.trim().toLowerCase();
    const aq = actionQuery.trim().toLowerCase();

    return logs.filter((row) => {
      if (modeFilter === "write" && !row.is_write) return false;
      if (modeFilter === "read" && row.is_write) return false;

      if (statusFilter !== "all" && row.status !== statusFilter) return false;

      if (selectedTool !== "all" && row.tool_name !== selectedTool) {
        return false;
      }

      if (uq) {
        const name = (row.user_name ?? "").toLowerCase();
        const email = (row.user_email ?? "").toLowerCase();
        const uniq = (row.user_uniqname ?? "").toLowerCase();
        if (!name.includes(uq) && !email.includes(uq) && !uniq.includes(uq)) {
          return false;
        }
      }

      if (aq) {
        const tool = row.tool_name.toLowerCase();
        const summary = (row.summary ?? "").toLowerCase();
        if (!tool.includes(aq) && !summary.includes(aq)) {
          return false;
        }
      }

      return true;
    });
  }, [logs, userQuery, actionQuery, selectedTool, modeFilter, statusFilter]);

  const stats = React.useMemo(() => {
    let writeCalls = 0;
    let errorOrDenied = 0;
    const uniqueUsers = new Set<string>();

    for (const row of filteredLogs) {
      if (row.is_write) writeCalls += 1;
      if (row.status === "error" || row.status === "denied") {
        errorOrDenied += 1;
      }
      const key =
        row.user_email ?? row.user_uniqname ?? row.user_name ?? row.id;
      uniqueUsers.add(key);
    }

    return {
      total: filteredLogs.length,
      writeCalls,
      errorOrDenied,
      uniqueUsers: uniqueUsers.size,
    };
  }, [filteredLogs]);

  const hasActiveFilters =
    userQuery.trim().length > 0 ||
    actionQuery.trim().length > 0 ||
    selectedTool !== "all" ||
    modeFilter !== "all" ||
    statusFilter !== "all";

  const clearFilters = () => {
    setUserQuery("");
    setActionQuery("");
    setSelectedTool("all");
    setModeFilter("all");
    setStatusFilter("all");
  };

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div
        className="grid grid-cols-2 gap-px border sm:grid-cols-4"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--border-rule)",
        }}
      >
        <div
          className="p-4 space-y-1"
          style={{ backgroundColor: "var(--bg-surface)" }}
        >
          <div
            className="font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Matching Calls
          </div>
          <div className="font-editorial text-2xl font-normal tabular-nums">
            {stats.total}
            {stats.total !== logs.length && (
              <span
                className="ml-1.5 font-tech text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                / {logs.length}
              </span>
            )}
          </div>
        </div>

        <div
          className="p-4 space-y-1"
          style={{ backgroundColor: "var(--bg-surface)" }}
        >
          <div
            className="font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Write Calls
          </div>
          <div
            className="font-editorial text-2xl font-normal tabular-nums"
            style={{ color: "var(--brand-gold-ink)" }}
          >
            {stats.writeCalls}
          </div>
        </div>

        <div
          className="p-4 space-y-1"
          style={{ backgroundColor: "var(--bg-surface)" }}
        >
          <div
            className="font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Errors / Denied
          </div>
          <div
            className="font-editorial text-2xl font-normal tabular-nums"
            style={{
              color:
                stats.errorOrDenied > 0
                  ? "var(--brand-scarlet)"
                  : "var(--text-primary)",
            }}
          >
            {stats.errorOrDenied}
          </div>
        </div>

        <div
          className="p-4 space-y-1"
          style={{ backgroundColor: "var(--bg-surface)" }}
        >
          <div
            className="font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Unique Users
          </div>
          <div
            className="font-editorial text-2xl font-normal tabular-nums"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            {stats.uniqueUsers}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div
        className="space-y-4 border-b pb-5"
        style={{ borderColor: "var(--border-rule)" }}
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="space-y-1">
            <label
              htmlFor="mcp-filter-user"
              className="block font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Search by User
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden={true}
              />
              <input
                id="mcp-filter-user"
                type="search"
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                placeholder="Name, uniqname, or email…"
                className="min-h-[44px] w-full border pl-9 pr-3 font-ui text-sm focus:outline-none"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-canvas)",
                  color: "var(--text-primary)",
                }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="mcp-filter-action"
              className="block font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Search by Action
            </label>
            <div className="relative">
              <Terminal
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden={true}
              />
              <input
                id="mcp-filter-action"
                type="search"
                value={actionQuery}
                onChange={(e) => setActionQuery(e.target.value)}
                placeholder="Tool name or summary…"
                className="min-h-[44px] w-full border pl-9 pr-3 font-ui text-sm focus:outline-none"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-canvas)",
                  color: "var(--text-primary)",
                }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="mcp-filter-tool-select"
              className="block font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Filter by Tool
            </label>
            <div className="relative">
              <select
                id="mcp-filter-tool-select"
                value={selectedTool}
                onChange={(e) => setSelectedTool(e.target.value)}
                className="min-h-[44px] w-full appearance-none border pl-3 pr-10 font-tech text-xs focus:outline-none"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-canvas)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">All tools ({distinctTools.length})</option>
                {distinctTools.map((tool) => (
                  <option key={tool} value={tool}>
                    {tool}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden={true}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter by mode"
            >
              <span
                className="mr-1 font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Mode:
              </span>
              {(
                [
                  { id: "all", label: "All" },
                  { id: "write", label: "Write" },
                  { id: "read", label: "Read" },
                ] as const
              ).map((opt) => {
                const active = modeFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setModeFilter(opt.id)}
                    aria-pressed={active}
                    className="inline-flex min-h-[44px] items-center border px-3 font-tech text-xs font-bold uppercase tracking-wider transition-colors hover:bg-[var(--bg-surface)]"
                    style={{
                      borderColor: active
                        ? "var(--brand-gold)"
                        : "var(--border-rule)",
                      backgroundColor: active
                        ? "#002855"
                        : "var(--bg-canvas)",
                      color: active ? "#FFFFFF" : "var(--text-primary)",
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter by status"
            >
              <span
                className="mr-1 font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Status:
              </span>
              {(
                [
                  { id: "all", label: "All" },
                  { id: "ok", label: "OK" },
                  { id: "error", label: "Error" },
                  { id: "denied", label: "Denied" },
                ] as const
              ).map((opt) => {
                const active = statusFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatusFilter(opt.id)}
                    aria-pressed={active}
                    className="inline-flex min-h-[44px] items-center border px-3 font-tech text-xs font-bold uppercase tracking-wider transition-colors hover:bg-[var(--bg-surface)]"
                    style={{
                      borderColor: active
                        ? "var(--brand-ieee-blue)"
                        : "var(--border-rule)",
                      backgroundColor: active
                        ? "var(--bg-surface)"
                        : "var(--bg-canvas)",
                      color: active
                        ? "var(--brand-ieee-blue)"
                        : "var(--text-primary)",
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span
              className="inline-flex items-center gap-1.5 font-tech text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              <ArrowDownWideNarrow className="h-3.5 w-3.5" aria-hidden={true} />
              <span>Most recent first</span>
            </span>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-tech text-xs font-bold uppercase tracking-wider transition-colors hover:bg-[var(--bg-surface)]"
                style={{
                  borderColor: "var(--brand-scarlet)",
                  color: "var(--brand-scarlet)",
                }}
              >
                <X className="h-3.5 w-3.5" aria-hidden={true} />
                <span>Clear filters</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredLogs.length === 0 ? (
        <div
          className="border p-8 text-center text-sm"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
            color: "var(--text-muted)",
          }}
        >
          {logs.length === 0
            ? "No MCP tool calls have been recorded yet."
            : "No MCP log entries match your current filters."}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div
            role="region"
            tabIndex={0}
            aria-label="MCP activity log table"
            className="hidden md:block border-t border-b overflow-x-auto"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr
                  className="border-b font-tech text-xs font-bold uppercase tracking-wider"
                  style={{
                    borderColor: "var(--border-rule)",
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-muted)",
                  }}
                >
                  <th className="px-4 py-3">Timestamp (ET)</th>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Action / Tool</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Summary</th>
                  <th className="px-4 py-3 text-right">Duration</th>
                </tr>
              </thead>
              <tbody
                className="divide-y"
                style={{ borderColor: "var(--border-rule)" }}
              >
                {filteredLogs.map((row) => {
                  const statusMeta = getStatusMeta(row.status);
                  return (
                    <tr
                      key={row.id}
                      className="align-top transition-colors hover:bg-[var(--bg-surface)]"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      <td
                        className="whitespace-nowrap px-4 py-3 font-tech text-xs tabular-nums"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {formatDetroitTimestamp(row.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-ui text-sm font-semibold">
                          {row.user_name || row.user_uniqname || "Unknown user"}
                        </div>
                        <div
                          className="font-tech text-xs"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {row.user_email || row.user_uniqname || "—"}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 font-tech text-xs uppercase tracking-wider">
                          <span
                            className="border px-1.5 py-0.5 font-semibold"
                            style={{
                              borderColor: "var(--border-rule)",
                              color: "var(--brand-ieee-blue)",
                            }}
                          >
                            {row.user_role_label}
                          </span>
                          {(row.token_name || row.token_prefix) && (
                            <span style={{ color: "var(--text-muted)" }}>
                              {row.token_name ?? "Token"}
                              {row.token_prefix ? ` (${row.token_prefix}…)` : ""}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <code
                          className="font-tech text-xs font-bold break-all"
                          style={{ color: "var(--text-primary)" }}
                        >
                          {row.tool_name}
                        </code>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className="inline-block border px-2 py-0.5 font-tech text-xs font-bold uppercase tracking-wider"
                          style={{
                            borderColor: row.is_write
                              ? "var(--brand-gold)"
                              : "var(--border-rule)",
                            color: row.is_write
                              ? "var(--brand-gold-ink)"
                              : "var(--text-muted)",
                          }}
                        >
                          {row.is_write ? "Write" : "Read"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusLabel
                          tone={statusMeta.tone}
                          label={statusMeta.label}
                        />
                      </td>
                      <td
                        className="max-w-sm px-4 py-3 text-xs leading-relaxed break-words"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {row.summary || (
                          <span style={{ color: "var(--text-muted)" }}>—</span>
                        )}
                      </td>
                      <td
                        className="whitespace-nowrap px-4 py-3 text-right font-tech text-xs tabular-nums"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {row.duration_ms != null ? `${row.duration_ms} ms` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="space-y-3 md:hidden">
            {filteredLogs.map((row) => {
              const statusMeta = getStatusMeta(row.status);
              const leftBorder =
                row.status === "error"
                  ? "3px solid var(--brand-scarlet)"
                  : row.is_write
                    ? "3px solid var(--brand-gold)"
                    : "3px solid var(--brand-ieee-blue)";

              return (
                <article
                  key={row.id}
                  className="border p-4 space-y-2.5"
                  style={{
                    borderColor: "var(--border-rule)",
                    borderLeft: leftBorder,
                    backgroundColor: "var(--bg-surface)",
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusLabel
                      tone={statusMeta.tone}
                      label={statusMeta.label}
                    />
                    <span
                      className="border px-2 py-0.5 font-tech text-xs font-bold uppercase tracking-wider"
                      style={{
                        borderColor: row.is_write
                          ? "var(--brand-gold)"
                          : "var(--border-rule)",
                        color: row.is_write
                          ? "var(--brand-gold-ink)"
                          : "var(--text-muted)",
                      }}
                    >
                      {row.is_write ? "Write" : "Read"}
                    </span>
                  </div>

                  <div>
                    <code
                      className="font-tech text-xs font-bold break-all"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {row.tool_name}
                    </code>
                  </div>

                  {row.summary && (
                    <p
                      className="text-xs leading-relaxed break-words"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {row.summary}
                    </p>
                  )}

                  <div
                    className="border-t pt-2.5 space-y-1 text-xs"
                    style={{ borderColor: "var(--border-rule)" }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-ui font-semibold">
                        {row.user_name || row.user_uniqname || "Unknown user"}
                      </span>
                      <span
                        className="border px-1.5 py-0.5 font-tech text-xs font-semibold uppercase tracking-wider"
                        style={{
                          borderColor: "var(--border-rule)",
                          color: "var(--brand-ieee-blue)",
                        }}
                      >
                        {row.user_role_label}
                      </span>
                    </div>
                    {row.user_email && (
                      <div
                        className="font-tech text-xs break-all"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {row.user_email}
                      </div>
                    )}
                    {(row.token_name || row.token_prefix) && (
                      <div
                        className="font-tech text-xs"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Token: {row.token_name ?? "Unnamed"}
                        {row.token_prefix ? ` (${row.token_prefix}…)` : ""}
                      </div>
                    )}
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 pt-1 font-tech text-xs tabular-nums"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <span>{formatDetroitTimestamp(row.created_at)}</span>
                      {row.duration_ms != null && (
                        <span className="tabular-nums">{row.duration_ms} ms</span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
