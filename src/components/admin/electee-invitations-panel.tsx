"use client";

import * as React from "react";
import {
  Check,
  ChevronDown,
  Copy,
  Mail,
  RefreshCw,
  Send,
  AlertTriangle,
} from "lucide-react";
import { StatusLabel } from "@/components/ui/status-label";
import type { SemesterRow } from "@/lib/progress/types";
import {
  bulkInviteElecteesAction,
  remindPendingInviteesAction,
  syncInvitationFunnelStatusesAction,
  type ElecteeInvitationRow,
  type InvitationStatus,
} from "@/app/admin/members/invite-actions";

interface ElecteeInvitationsPanelProps {
  semesters: SemesterRow[];
  invitations: ElecteeInvitationRow[];
  tableReady: boolean;
  canInvite: boolean;
  onBanner: (banner: { ok: boolean; message: string }) => void;
}

const STATUS_META: Record<
  InvitationStatus,
  { label: string; tone: "neutral" | "pending" | "info" | "approved" }
> = {
  invited: { label: "Invited", tone: "neutral" },
  opened: { label: "Opened", tone: "info" },
  account_created: { label: "Account Created", tone: "pending" },
  requested: { label: "Requested", tone: "pending" },
  approved: { label: "Approved", tone: "approved" },
};

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function ElecteeInvitationsPanel({
  semesters,
  invitations,
  tableReady,
  canInvite,
  onBanner,
}: ElecteeInvitationsPanelProps) {
  const defaultSemId =
    semesters.find((s) => s.is_active)?.id ?? semesters[0]?.id ?? "";
  const [selectedSemId, setSelectedSemId] = React.useState(defaultSemId);
  const [degreeTrack, setDegreeTrack] = React.useState<"undergrad" | "grad">(
    "undergrad"
  );
  const [rawInput, setRawInput] = React.useState("");
  const [sendEmails, setSendEmails] = React.useState(true);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const filteredInvitations = React.useMemo(() => {
    if (!selectedSemId) return invitations;
    return invitations.filter((inv) => inv.semester_id === selectedSemId);
  }, [invitations, selectedSemId]);

  const counts = React.useMemo(() => {
    const invited = filteredInvitations.length;
    const opened = filteredInvitations.filter((i) =>
      ["opened", "account_created", "requested", "approved"].includes(i.status)
    ).length;
    const accountCreated = filteredInvitations.filter((i) =>
      ["account_created", "requested", "approved"].includes(i.status)
    ).length;
    const requested = filteredInvitations.filter((i) =>
      ["requested", "approved"].includes(i.status)
    ).length;
    const approved = filteredInvitations.filter(
      (i) => i.status === "approved"
    ).length;
    const pendingReminder = filteredInvitations.filter(
      (i) => i.status === "invited" || i.status === "opened"
    ).length;
    return {
      invited,
      opened,
      accountCreated,
      requested,
      approved,
      pendingReminder,
    };
  }, [filteredInvitations]);

  function handleBulkInvite(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const res = await bulkInviteElecteesAction({
        semesterId: selectedSemId,
        rawCsvOrEmails: rawInput,
        degreeTrack,
        sendEmails,
      });
      onBanner({ ok: res.ok, message: res.message });
      if (res.ok) setRawInput("");
    });
  }

  function handleSyncFunnel() {
    startTransition(async () => {
      const res = await syncInvitationFunnelStatusesAction(selectedSemId);
      onBanner({ ok: res.ok, message: res.message });
    });
  }

  function handleRemindPending() {
    startTransition(async () => {
      const res = await remindPendingInviteesAction(selectedSemId);
      onBanner({ ok: res.ok, message: res.message });
    });
  }

  function handleCopyLink(inv: ElecteeInvitationRow) {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://hkn.eecs.umich.edu";
    const url = `${origin}/invite/${inv.invite_token}`;
    navigator.clipboard?.writeText(url).then(() => {
      setCopiedId(inv.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === inv.id ? null : prev));
      }, 2000);
    });
  }

  const kpis = [
    { label: "Invited", value: counts.invited, accent: "var(--border-rule)" },
    { label: "Opened", value: counts.opened, accent: "var(--brand-ieee-blue)" },
    {
      label: "Account Created",
      value: counts.accountCreated,
      accent: "var(--status-pending)",
    },
    {
      label: "Requested",
      value: counts.requested,
      accent: "var(--status-pending)",
    },
    {
      label: "Approved",
      value: counts.approved,
      accent: "var(--status-approved)",
    },
  ];

  return (
    <div className="space-y-8">
      {!tableReady && (
        <div
          className="flex items-start gap-3 border-l-4 p-4 text-sm"
          style={{
            borderColor: "var(--status-pending)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <AlertTriangle
            className="h-4 w-4 shrink-0 mt-0.5"
            style={{ color: "var(--status-pending)" }}
            aria-hidden="true"
          />
          <div className="space-y-1">
            <div className="font-semibold">
              Database migration pending for electee invitations
            </div>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Apply{" "}
              <code className="font-tech">
                supabase/migrations/202612180006_audit_hardening_and_new_features.sql
              </code>{" "}
              to enable bulk electee invitations and funnel tracking.
            </p>
          </div>
        </div>
      )}

      {/* Semester Filter & Funnel Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <label
            htmlFor="invite-semester-select"
            className="font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Semester
          </label>
          <div className="relative">
            <select
              id="invite-semester-select"
              value={selectedSemId}
              onChange={(e) => setSelectedSemId(e.target.value)}
              className="min-h-[44px] appearance-none border pl-3 pr-10 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            >
              {semesters.length === 0 && (
                <option value="">All Invitations (No semesters)</option>
              )}
              {semesters.map((sem) => (
                <option key={sem.id} value={sem.id}>
                  {sem.name}
                  {sem.is_active ? " (Active)" : ""}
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!canInvite || !tableReady || isPending}
            onClick={handleSyncFunnel}
            className="inline-flex min-h-[44px] items-center gap-2 border px-4 font-ui text-xs font-bold uppercase tracking-wider hover:bg-[var(--bg-surface)] disabled:opacity-50"
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--text-primary)",
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sync Funnel</span>
          </button>

          <button
            type="button"
            disabled={
              !canInvite ||
              !tableReady ||
              isPending ||
              counts.pendingReminder === 0
            }
            onClick={handleRemindPending}
            className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white tabular-nums transition-colors hover:bg-[#001B3A] disabled:opacity-50"
          >
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Remind Pending ({counts.pendingReminder})</span>
          </button>
        </div>
      </div>

      {/* Funnel KPI Strip */}
      <div
        className="grid grid-cols-2 gap-px border sm:grid-cols-5"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--border-rule)",
        }}
      >
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="p-4 space-y-1 border-t-2"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderTopColor: kpi.accent,
            }}
          >
            <div
              className="font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              {kpi.label}
            </div>
            <div className="font-editorial text-3xl leading-none tabular-nums">
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Bulk Invite Form */}
      <form
        onSubmit={handleBulkInvite}
        className="border p-5 space-y-4"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="space-y-1">
          <h2 className="font-editorial text-2xl font-normal">
            Bulk Invite Electees
          </h2>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Paste one <code className="font-tech">@umich.edu</code> email per
            line, or CSV lines formatted as{" "}
            <code className="font-tech">Full Name, uniqname@umich.edu</code>.
            Each invitee receives a unique onboarding link.
          </p>
        </div>

        <textarea
          value={rawInput}
          onChange={(e) => setRawInput(e.target.value)}
          rows={5}
          required
          disabled={!canInvite || !tableReady}
          aria-label="Electee emails or CSV list"
          placeholder={
            "Jane Doe, jdoe@umich.edu\nalexsmith@umich.edu\nPriya Patel, ppatel@umich.edu"
          }
          className="w-full border p-3 font-tech text-xs"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--border-rule)",
            color: "var(--text-primary)",
          }}
        />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <label
                htmlFor="invite-track"
                className="font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Track
              </label>
              <div className="relative">
                <select
                  id="invite-track"
                  value={degreeTrack}
                  onChange={(e) =>
                    setDegreeTrack(
                      e.target.value === "grad" ? "grad" : "undergrad"
                    )
                  }
                  disabled={!canInvite || !tableReady}
                  className="min-h-[44px] appearance-none border pl-3 pr-10 text-xs"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="undergrad">Undergraduate</option>
                  <option value="grad">Graduate</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  aria-hidden="true"
                />
              </div>
            </div>

            <label className="inline-flex min-h-[44px] items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={sendEmails}
                onChange={(e) => setSendEmails(e.target.checked)}
                disabled={!canInvite || !tableReady}
                className="h-4 w-4"
              />
              <span>Send personalized invite emails now</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={!canInvite || !tableReady || isPending || !rawInput.trim()}
            className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isPending
                ? "Sending..."
                : sendEmails
                  ? "Invite & Send Emails"
                  : "Save Invitations"}
            </span>
          </button>
        </div>
      </form>

      {/* Invitations Table */}
      <div className="space-y-3">
        <h3 className="font-tech text-xs font-bold uppercase tracking-widest">
          Invitation Roster ({filteredInvitations.length})
        </h3>

        {filteredInvitations.length === 0 ? (
          <div
            className="border p-6 text-sm"
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--text-muted)",
            }}
          >
            {tableReady
              ? "No invitations recorded for this semester yet."
              : "Invitation list unavailable until the database migration is applied."}
          </div>
        ) : (
          <>
            <div
              role="region"
              aria-label="Electee invitation roster"
              tabIndex={0}
              className="hidden md:block overflow-x-auto border"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <table className="w-full text-left text-xs">
                <thead
                  className="border-b font-tech uppercase tracking-wider"
                  style={{
                    borderColor: "var(--border-rule)",
                    color: "var(--text-muted)",
                    backgroundColor: "var(--bg-surface)",
                  }}
                >
                  <tr>
                    <th className="px-3 py-2.5">Name / Email</th>
                    <th className="px-3 py-2.5">Track</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Invited</th>
                    <th className="px-3 py-2.5">Opened</th>
                    <th className="px-3 py-2.5">Reminded</th>
                    <th className="px-3 py-2.5 text-right">Invite Link</th>
                  </tr>
                </thead>
                <tbody
                  className="divide-y"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  {filteredInvitations.map((inv) => {
                    const meta = STATUS_META[inv.status] ?? STATUS_META.invited;
                    const isCopied = copiedId === inv.id;
                    return (
                      <tr key={inv.id}>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold">
                            {inv.full_name || "—"}
                          </div>
                          <div
                            className="font-tech text-xs"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {inv.email}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-tech uppercase">
                          {inv.degree_track === "grad" ? "Grad" : "UG"}
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusLabel tone={meta.tone} label={meta.label} />
                        </td>
                        <td className="px-3 py-2.5 font-tech tabular-nums">
                          {formatShortDate(inv.invited_at)}
                        </td>
                        <td className="px-3 py-2.5 font-tech tabular-nums">
                          {formatShortDate(inv.opened_at)}
                        </td>
                        <td className="px-3 py-2.5 font-tech tabular-nums">
                          {formatShortDate(inv.last_reminded_at)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleCopyLink(inv)}
                            className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-ui text-xs font-bold uppercase hover:bg-[var(--bg-surface)]"
                            style={{ borderColor: "var(--border-rule)" }}
                          >
                            {isCopied ? (
                              <>
                                <Check
                                  className="h-3.5 w-3.5"
                                  style={{ color: "var(--status-approved)" }}
                                  aria-hidden="true"
                                />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div
              className="md:hidden divide-y border"
              style={{ borderColor: "var(--border-rule)" }}
            >
              {filteredInvitations.map((inv) => {
                const meta = STATUS_META[inv.status] ?? STATUS_META.invited;
                const isCopied = copiedId === inv.id;
                return (
                  <div key={inv.id} className="p-4 space-y-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">
                          {inv.full_name || "—"}
                        </div>
                        <div
                          className="font-tech truncate"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {inv.email}
                        </div>
                      </div>
                      <StatusLabel tone={meta.tone} label={meta.label} />
                    </div>

                    <dl className="grid grid-cols-2 gap-2 font-tech tabular-nums">
                      <div>
                        <dt style={{ color: "var(--text-muted)" }}>Track</dt>
                        <dd className="uppercase font-semibold">
                          {inv.degree_track === "grad" ? "Grad" : "UG"}
                        </dd>
                      </div>
                      <div>
                        <dt style={{ color: "var(--text-muted)" }}>Invited</dt>
                        <dd>{formatShortDate(inv.invited_at)}</dd>
                      </div>
                      <div>
                        <dt style={{ color: "var(--text-muted)" }}>Opened</dt>
                        <dd>{formatShortDate(inv.opened_at)}</dd>
                      </div>
                      <div>
                        <dt style={{ color: "var(--text-muted)" }}>Reminded</dt>
                        <dd>{formatShortDate(inv.last_reminded_at)}</dd>
                      </div>
                    </dl>

                    <button
                      type="button"
                      onClick={() => handleCopyLink(inv)}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 border px-3 font-ui text-xs font-bold uppercase hover:bg-[var(--bg-surface)]"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      {isCopied ? (
                        <>
                          <Check
                            className="h-3.5 w-3.5"
                            style={{ color: "var(--status-approved)" }}
                            aria-hidden="true"
                          />
                          <span>Copied Invite Link</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy Invite Link</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
