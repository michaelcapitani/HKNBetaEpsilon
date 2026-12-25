"use client";

import * as React from "react";
import { BarChart3, ChevronDown, Download } from "lucide-react";
import {
  updateTutoringQueueStatusAction,
  type TutoringQueueStatus,
} from "@/app/tutoring/queue-actions";
import type {
  TutoringDemandEntry,
  TutoringQueueSignup,
} from "@/lib/events/tutoring";
import { buildCsv } from "@/lib/csv";

function formatQueueStatusBadge(status: TutoringQueueStatus): {
  label: string;
  style: React.CSSProperties;
} {
  switch (status) {
    case "waiting":
      return {
        label: "Waiting",
        style: {
          borderColor: "var(--brand-gold)",
          backgroundColor:
            "color-mix(in srgb, var(--brand-gold) 18%, transparent)",
          color: "var(--brand-gold-ink)",
        },
      };
    case "in_session":
      return {
        label: "In Session",
        style: {
          borderColor: "var(--brand-ieee-blue)",
          backgroundColor:
            "color-mix(in srgb, var(--brand-ieee-blue) 14%, transparent)",
          color: "var(--brand-ieee-blue)",
        },
      };
    case "completed":
      return {
        label: "Completed",
        style: {
          borderColor: "var(--status-approved)",
          backgroundColor:
            "color-mix(in srgb, var(--status-approved) 14%, transparent)",
          color: "var(--status-approved)",
        },
      };
    case "cancelled":
      return {
        label: "Cancelled",
        style: {
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
          color: "var(--text-muted)",
        },
      };
    default:
      return {
        label: "Scheduled",
        style: {
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-canvas)",
          color: "var(--text-secondary)",
        },
      };
  }
}

function formatShortTime(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function DemandHeatmapCard({
  entries,
}: {
  entries: TutoringDemandEntry[];
}) {
  const [open, setOpen] = React.useState(false);
  const panelId = React.useId();

  const maxCount = React.useMemo(
    () => Math.max(1, ...entries.map((e) => e.count)),
    [entries]
  );

  const totalRequests = React.useMemo(
    () => entries.reduce((sum, e) => sum + e.count, 0),
    [entries]
  );

  const handleExportCsv = () => {
    const csv = buildCsv(
      ["Course / Topic", "Total Sign-Ups", "Active / Waiting", "Completed"],
      entries.map((e) => [
        e.topic,
        e.count,
        e.waitingCount,
        e.completedCount,
      ])
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const dateSlug = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `hkn-tutoring-demand-${dateSlug}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Course and Topic Demand Heatmap"
      className="border"
      style={{
        borderColor: "var(--border-rule)",
        backgroundColor: "var(--bg-surface)",
        borderTop: "3px solid var(--brand-gold)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-controls={panelId}
          className="inline-flex min-h-[44px] flex-1 items-center gap-2 text-left"
        >
          <BarChart3
            className="h-4 w-4 shrink-0"
            style={{ color: "var(--brand-ieee-blue)" }}
            aria-hidden="true"
          />
          <span className="font-tech text-xs font-bold uppercase tracking-wider">
            Course &amp; Topic Demand Heatmap
          </span>
          <span
            className="border px-2 py-0.5 font-tech text-xs font-semibold tabular-nums"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
              color: "var(--text-muted)",
            }}
          >
            {entries.length} topics · {totalRequests} requests
          </span>
          <ChevronDown
            className={`ml-auto h-4 w-4 shrink-0 transition-transform ${
              open ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>

        {entries.length > 0 && (
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-tech text-xs font-bold uppercase tracking-wider hover:bg-[var(--bg-canvas)]"
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--brand-ieee-blue)",
              backgroundColor: "var(--bg-canvas)",
            }}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export Demand CSV</span>
          </button>
        )}
      </div>

      {open && (
        <div
          id={panelId}
          className="border-t px-4 py-4 space-y-3"
          style={{ borderColor: "var(--border-rule)" }}
        >
          {entries.length === 0 ? (
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              No student sign-up topics recorded yet. As students request
              courses or advising topics, demand bars will appear here to help
              plan review sessions.
            </p>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Officer-only summary of the most requested courses and advising
                topics from student sign-ups.
              </p>
              <ul className="space-y-2">
                {entries.map((entry) => {
                  const pct = Math.max(
                    4,
                    Math.round((entry.count / maxCount) * 100)
                  );
                  return (
                    <li key={entry.topic} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-tech font-semibold">
                          {entry.topic}
                        </span>
                        <span
                          className="font-tech tabular-nums"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {entry.count}{" "}
                          {entry.count === 1 ? "request" : "requests"}
                          {entry.waitingCount > 0
                            ? ` · ${entry.waitingCount} active`
                            : ""}
                        </span>
                      </div>
                      <div
                        className="h-2.5 w-full overflow-hidden border"
                        style={{
                          borderColor: "var(--border-rule)",
                          backgroundColor: "var(--bg-canvas)",
                        }}
                      >
                        <div
                          className="h-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor:
                              entry.count === maxCount
                                ? "var(--brand-gold)"
                                : "var(--brand-ieee-blue)",
                          }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function ShiftCheckInQueue({
  signups,
  onSignupsChange,
}: {
  signups: TutoringQueueSignup[];
  onSignupsChange: (next: TutoringQueueSignup[]) => void;
}) {
  const hasActive = signups.some(
    (s) => s.queue_status === "waiting" || s.queue_status === "in_session"
  );
  const [open, setOpen] = React.useState(hasActive);
  const [pendingId, setPendingId] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const panelId = React.useId();

  const handleStatusChange = async (
    id: string,
    nextStatus: TutoringQueueStatus
  ) => {
    setPendingId(id);
    setErrorMsg(null);
    const res = await updateTutoringQueueStatusAction({
      signupId: id,
      queueStatus: nextStatus,
    });
    setPendingId(null);
    if (!res.ok) {
      setErrorMsg(res.message || "Could not update queue status.");
      return;
    }
    onSignupsChange(
      signups.map((row) =>
        row.id === id
          ? {
              ...row,
              queue_status: res.queueStatus ?? nextStatus,
              checked_in_at:
                res.checked_in_at !== undefined
                  ? res.checked_in_at
                  : row.checked_in_at,
              completed_at:
                res.completed_at !== undefined
                  ? res.completed_at
                  : row.completed_at,
            }
          : row
      )
    );
  };

  return (
    <div
      className="border-t pt-3.5 space-y-2"
      style={{ borderColor: "var(--border-rule)" }}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex min-h-[44px] w-full items-center justify-between gap-2 border px-3 text-left font-tech text-xs font-bold uppercase tracking-wider hover:bg-[var(--bg-surface)]"
        style={{
          borderColor: "var(--border-rule)",
          color: "var(--brand-ieee-blue)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <span>Tutor Queue &amp; Student Sign-Ups ({signups.length})</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div id={panelId} className="space-y-2">
          {errorMsg && (
            <p
              role="alert"
              className="border-l-4 px-3 py-2 text-xs"
              style={{
                borderColor: "var(--brand-scarlet)",
                backgroundColor: "var(--bg-surface)",
                color: "var(--brand-scarlet)",
              }}
            >
              {errorMsg}
            </p>
          )}
          <div
            className="divide-y border"
            style={{ borderColor: "var(--border-rule)" }}
          >
            {signups.map((s) => {
              const badge = formatQueueStatusBadge(s.queue_status);
              const isBusy = pendingId === s.id;
              const checkedInTime = formatShortTime(s.checked_in_at);
              const completedTime = formatShortTime(s.completed_at);

              return (
                <div
                  key={s.id}
                  className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between"
                  style={{ backgroundColor: "var(--bg-canvas)" }}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-ui text-sm font-bold">
                        {s.student_name}
                      </span>
                      <span
                        className="border px-2 py-0.5 font-tech text-xs font-semibold"
                        style={badge.style}
                      >
                        {badge.label}
                      </span>
                      {s.course_or_topic && (
                        <span
                          className="border px-2 py-0.5 font-tech text-xs"
                          style={{
                            borderColor: "var(--border-rule)",
                            color: "var(--brand-ieee-blue)",
                          }}
                        >
                          {s.course_or_topic}
                        </span>
                      )}
                    </div>
                    <div
                      className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs tabular-nums"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {s.preferred_advisor_name && (
                        <span>Prefers: {s.preferred_advisor_name}</span>
                      )}
                      {checkedInTime && <span>Checked in {checkedInTime}</span>}
                      {completedTime && <span>Done {completedTime}</span>}
                    </div>
                    {s.notes && (
                      <p
                        className="text-xs leading-relaxed"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {s.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {s.queue_status === "scheduled" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleStatusChange(s.id, "waiting")}
                        className="min-h-[44px] bg-[#002855] px-3.5 font-tech text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
                      >
                        {isBusy ? "Saving..." : "Check In"}
                      </button>
                    )}
                    {s.queue_status === "waiting" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleStatusChange(s.id, "in_session")
                        }
                        className="min-h-[44px] bg-[#00629B] px-3.5 font-tech text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
                      >
                        {isBusy ? "Saving..." : "Start Session"}
                      </button>
                    )}
                    {s.queue_status === "in_session" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleStatusChange(s.id, "completed")
                        }
                        className="min-h-[44px] border px-3.5 font-tech text-xs font-bold uppercase tracking-wider disabled:opacity-50"
                        style={{
                          borderColor: "var(--status-approved)",
                          backgroundColor:
                            "color-mix(in srgb, var(--status-approved) 12%, transparent)",
                          color: "var(--status-approved)",
                        }}
                      >
                        {isBusy ? "Saving..." : "Complete"}
                      </button>
                    )}
                    {(s.queue_status === "scheduled" ||
                      s.queue_status === "waiting") && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleStatusChange(s.id, "cancelled")
                        }
                        className="min-h-[44px] border px-3 font-tech text-xs font-semibold uppercase tracking-wider hover:bg-[var(--bg-surface)] disabled:opacity-50"
                        style={{
                          borderColor: "var(--border-rule)",
                          color: "var(--text-muted)",
                        }}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
