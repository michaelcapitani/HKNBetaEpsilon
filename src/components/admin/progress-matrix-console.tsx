"use client";

import * as React from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  Download,
  FileText,
  Search,
} from "lucide-react";
import {
  awardTrackKey,
  REQUIREMENT_TRACK_OPTIONS,
  type AwardTrackRow,
  type MemberProgressRow,
  type RequirementCategoryRow,
  type RequirementTrack,
  type SemesterRow,
} from "@/lib/progress/types";
import { buildProgressMatrixCsv } from "@/lib/progress/engine";
import { StatusLabel } from "@/components/ui/status-label";
import { ResponsiveDataTable } from "@/components/ui/responsive-data-table";
import { ConsoleBanner } from "@/components/ui/console-banner";
import { useConfirmDialog } from "@/components/ui/confirm-dialog";
import { Select } from "@/components/ui/select";
import { runViewTransition } from "@/lib/ui/view-transition";
import {
  awardAdhocCreditAction,
  bulkPromoteCompletedElecteesAction,
  toggleManualCheckAction,
} from "@/app/admin/progress/actions";

interface ProgressMatrixConsoleProps {
  semesters: SemesterRow[];
  activeSemester: SemesterRow;
  track: RequirementTrack;
  awardTracks?: AwardTrackRow[];
  categories: RequirementCategoryRow[];
  rows: MemberProgressRow[];
  canEdit: boolean;
}

export function ProgressMatrixConsole({
  semesters,
  activeSemester,
  track,
  awardTracks = [],
  categories,
  rows,
  canEdit,
}: ProgressMatrixConsoleProps) {
  const [query, setQuery] = React.useState("");
  const deferredQuery = React.useDeferredValue(query);
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | "complete" | "behind" | "pending_pdfs"
  >("all");
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();
  const { confirm, dialog: confirmDialog } = useConfirmDialog();

  const completedElecteeIds = React.useMemo(
    () =>
      rows
        .filter(
          (r) =>
            r.allComplete && r.profile.membership_status === "electee"
        )
        .map((r) => r.profile.id),
    [rows]
  );

  const pendingPdfCount = React.useMemo(
    () =>
      rows.filter((r) =>
        r.categories.some((c) => Boolean(c.submission) && !c.manualChecked)
      ).length,
    [rows]
  );

  const filteredRows = React.useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (
        q &&
        !r.profile.full_name.toLowerCase().includes(q) &&
        !r.profile.email.toLowerCase().includes(q) &&
        !(r.profile.uniqname ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      if (statusFilter === "complete") return r.allComplete;
      if (statusFilter === "behind") return !r.allProjectedComplete;
      if (statusFilter === "pending_pdfs") {
        return r.categories.some(
          (c) => Boolean(c.submission) && !c.manualChecked
        );
      }
      return true;
    });
  }, [rows, deferredQuery, statusFilter]);

  async function handleBulkPromote() {
    if (completedElecteeIds.length === 0) return;
    const ok = await confirm({
      title: "Promote Completed Electees?",
      description: `Promote ${completedElecteeIds.length} completed electee(s) to Active Member for ${activeSemester.name}?`,
      confirmLabel: "Promote to Active",
      tone: "default",
    });
    if (!ok) {
      return;
    }
    startTransition(async () => {
      const res = await bulkPromoteCompletedElecteesAction(
        completedElecteeIds,
        activeSemester.name
      );
      setBanner(res);
    });
  }

  const completeCount = rows.filter((r) => r.allComplete).length;
  const onTrackCount = rows.filter(
    (r) => !r.allComplete && r.allProjectedComplete
  ).length;

  function handleExportCsv() {
    const csv = buildProgressMatrixCsv(filteredRows, categories);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hkn-progress-${activeSemester.slug}-${track}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleToggleCheck(
    categoryId: string,
    profileId: string,
    nextVal: boolean
  ) {
    startTransition(async () => {
      const res = await toggleManualCheckAction(
        activeSemester.id,
        categoryId,
        profileId,
        nextVal
      );
      setBanner(res);
    });
  }

  function handleAwardAdhoc(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await awardAdhocCreditAction(formData);
      setBanner(res);
      if (res.ok) form.reset();
    });
  }

  return (
    <div className="space-y-8">
      {banner && (
        <ConsoleBanner
          tone={banner.ok ? "success" : "error"}
          message={banner.message}
          onDismiss={() => setBanner(null)}
        />
      )}

      {/* Semester + Track Navigation & CSV Export */}
      <div
        className="flex flex-col gap-4 border-b pb-4 lg:flex-row lg:items-center lg:justify-between"
        style={{ borderColor: "var(--border-rule)" }}
      >
        <div className="flex flex-wrap items-center gap-2">
          {semesters.map((sem) => (
            <Link
              key={sem.id}
              href={`/admin/progress?semester=${sem.slug}&track=${track}`}
              className="inline-flex min-h-[44px] items-center border px-3 font-ui text-xs font-bold uppercase tracking-wider"
              style={{
                borderColor:
                  sem.id === activeSemester.id
                    ? "var(--brand-gold)"
                    : "var(--border-rule)",
                backgroundColor:
                  sem.id === activeSemester.id
                    ? "var(--bg-surface)"
                    : "transparent",
              }}
            >
              {sem.name}
            </Link>
          ))}

          <span className="mx-1 text-xs" style={{ color: "var(--text-muted)" }}>
            |
          </span>

          {REQUIREMENT_TRACK_OPTIONS.map((opt) => (
            <Link
              key={opt.value}
              href={`/admin/progress?semester=${activeSemester.slug}&track=${opt.value}`}
              className="inline-flex min-h-[44px] items-center border px-3 font-tech text-xs font-bold uppercase"
              style={{
                borderColor:
                  track === opt.value
                    ? "var(--brand-ieee-blue)"
                    : "var(--border-rule)",
                color:
                  track === opt.value
                    ? "var(--brand-ieee-blue)"
                    : "var(--text-muted)",
              }}
            >
              {opt.shortLabel}
            </Link>
          ))}

          {awardTracks.map((award) => {
            const key = awardTrackKey(award.slug);
            const active = track === key;
            return (
              <Link
                key={award.id}
                href={`/admin/progress?semester=${activeSemester.slug}&track=${encodeURIComponent(key)}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-tech text-xs font-bold uppercase"
                style={{
                  borderColor: active
                    ? "var(--brand-gold)"
                    : "var(--border-rule)",
                  color: active ? "var(--status-pending)" : "var(--text-muted)",
                }}
              >
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{award.name}</span>
              </Link>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] tabular-nums"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Export CSV ({filteredRows.length})</span>
        </button>
      </div>

      {/* Sticky Contextual Action Bar when reviewing Pending PDFs or Completed Electees (T3.2) */}
      {canEdit &&
        (completedElecteeIds.length > 0 ||
          (statusFilter === "pending_pdfs" && pendingPdfCount > 0)) && (
          <div
            className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 border-2 px-4 py-3 shadow-lg"
            style={{
              borderColor:
                statusFilter === "pending_pdfs"
                  ? "var(--brand-ieee-blue)"
                  : "var(--brand-gold)",
              backgroundColor: "var(--bg-canvas)",
            }}
          >
            <div className="flex flex-wrap items-center gap-3 text-xs">
              {statusFilter === "pending_pdfs" && pendingPdfCount > 0 && (
                <span className="inline-flex items-center gap-1.5 font-tech font-bold uppercase tracking-wider tabular-nums">
                  <FileText
                    className="h-4 w-4"
                    style={{ color: "var(--brand-ieee-blue)" }}
                    aria-hidden="true"
                  />
                  <span>
                    {pendingPdfCount} member{pendingPdfCount === 1 ? "" : "s"}{" "}
                    awaiting PDF verification
                  </span>
                </span>
              )}
              {completedElecteeIds.length > 0 && (
                <span className="inline-flex items-center gap-1.5 font-tech font-bold uppercase tracking-wider tabular-nums">
                  <CheckCircle2
                    className="h-4 w-4"
                    style={{ color: "var(--brand-gold-ink)" }}
                    aria-hidden="true"
                  />
                  <span>
                    {completedElecteeIds.length} completed electee
                    {completedElecteeIds.length === 1 ? "" : "s"} ready for
                    initiation promotion
                  </span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {statusFilter !== "pending_pdfs" && pendingPdfCount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    runViewTransition(() => setStatusFilter("pending_pdfs"))
                  }
                  className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-tech text-xs font-bold uppercase tracking-wider tabular-nums hover:bg-[var(--bg-surface)]"
                  style={{
                    borderColor: "var(--brand-ieee-blue)",
                    color: "var(--brand-ieee-blue)",
                  }}
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Review {pendingPdfCount} Pending PDFs</span>
                </button>
              )}
              {completedElecteeIds.length > 0 && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleBulkPromote}
                  className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#FFC72C] px-4 font-ui text-xs font-bold uppercase tracking-wider text-[#002855] tabular-nums disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Promote {completedElecteeIds.length} to Active Member
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

      {/* Summary Strip, Quick Filter Pills, Bulk Promote & Search */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "all", label: `All (${rows.length})` },
              { key: "complete", label: `Complete (${completeCount})` },
              {
                key: "behind",
                label: `Behind (${rows.length - completeCount - onTrackCount})`,
              },
              { key: "pending_pdfs", label: `Pending PDFs (${pendingPdfCount})` },
            ] as const
          ).map((pill) => (
            <button
              key={pill.key}
              type="button"
              aria-pressed={statusFilter === pill.key}
              onClick={() => runViewTransition(() => setStatusFilter(pill.key))}
              className="min-h-[44px] border px-3 font-tech text-xs font-bold uppercase tracking-wider tabular-nums"
              style={{
                borderColor:
                  statusFilter === pill.key
                    ? "var(--brand-gold)"
                    : "var(--border-rule)",
                backgroundColor:
                  statusFilter === pill.key ? "#002855" : "var(--bg-canvas)",
                color:
                  statusFilter === pill.key ? "#FFFFFF" : "var(--text-primary)",
              }}
            >
              {pill.label}
            </button>
          ))}

          {canEdit && completedElecteeIds.length > 0 && (
            <button
              type="button"
              disabled={isPending}
              onClick={handleBulkPromote}
              className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#FFC72C] px-3.5 font-ui text-xs font-bold uppercase tracking-wider text-[#002855] tabular-nums disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Promote {completedElecteeIds.length} Completed Electee
                {completedElecteeIds.length === 1 ? "" : "s"}
              </span>
            </button>
          )}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: "var(--text-muted)" }}
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter members..."
            aria-label="Filter progress matrix"
            className="min-h-[44px] w-full border pl-10 pr-3 text-sm"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
            }}
          />
        </div>
      </div>

      {/* Chapter Progress Matrix Single-DOM Responsive Table (P1) */}
      <ResponsiveDataTable
        caption="Chapter progress matrix"
        tableClassName="text-xs"
        stickyFirstColumn
      >
        <thead className="font-tech uppercase tracking-wider">
          <tr>
            <th
              scope="col"
              className="md:sticky md:left-0 z-10 px-4 py-3 md:border-r"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-rule)",
              }}
            >
              Member
            </th>
            <th scope="col" className="px-4 py-3">Standing</th>
            {categories.map((cat) => (
              <th key={cat.id} scope="col" className="px-4 py-3 whitespace-nowrap">
                <div>{cat.name}</div>
                <div className="text-xs font-normal tabular-nums">
                  Target: {Number(cat.target_value)} {cat.unit}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filteredRows.map((row) => (
            <tr key={row.profile.id}>
              <td
                data-primary="true"
                data-label="Member"
                className="md:sticky md:left-0 z-10 px-4 py-3 md:whitespace-nowrap md:border-r"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                }}
              >
                <div className="font-semibold text-sm">
                  {row.profile.full_name ||
                    row.profile.uniqname ||
                    row.profile.email}
                </div>
                <div
                  className="font-tech text-xs truncate"
                  style={{ color: "var(--text-muted)" }}
                >
                  {row.profile.email}
                </div>
              </td>
              <td
                data-label="Standing"
                className="px-4 py-3 whitespace-nowrap tabular-nums"
              >
                {row.allComplete ? (
                  <StatusLabel tone="approved" label="Complete" />
                ) : row.allProjectedComplete ? (
                  <StatusLabel tone="pending" label="On Track" />
                ) : (
                  <StatusLabel
                    tone="neutral"
                    label={`${row.completedCount}/${row.totalCategories}`}
                  />
                )}
              </td>
              {row.categories.map((summary) => (
                <td
                  key={summary.category.id}
                  data-label={`${summary.category.name} (Target: ${Number(summary.category.target_value)} ${summary.category.unit})`}
                  className="px-4 py-3 md:whitespace-nowrap"
                >
                  {summary.category.unit === "checklist" ? (
                    <div className="flex flex-wrap md:flex-col items-center md:items-start gap-2 md:gap-1.5">
                      {canEdit ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            handleToggleCheck(
                              summary.category.id,
                              row.profile.id,
                              !summary.manualChecked
                            )
                          }
                          className="inline-flex min-h-[44px] items-center border px-3 font-tech text-xs font-bold uppercase disabled:opacity-50"
                          style={{
                            borderColor: summary.manualChecked
                              ? "var(--status-approved)"
                              : "var(--border-rule)",
                            color: summary.manualChecked
                              ? "var(--status-approved)"
                              : "var(--text-muted)",
                          }}
                        >
                          {summary.manualChecked ? "✓ Verified" : "Mark Done"}
                        </button>
                      ) : (
                        <StatusLabel
                          tone={summary.manualChecked ? "approved" : "neutral"}
                          label={summary.manualChecked ? "Verified" : "Pending"}
                        />
                      )}
                      {summary.submission && (
                        <a
                          href={`/api/requirements/submission?id=${encodeURIComponent(summary.submission.id)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[44px] items-center gap-1 font-tech text-xs font-semibold uppercase hover:underline"
                          style={{ color: "var(--brand-ieee-blue)" }}
                          title={summary.submission.file_name}
                        >
                          <FileText className="h-3.5 w-3.5" aria-hidden={true} />
                          <span>View PDF</span>
                        </a>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-wrap md:block items-center gap-3 md:space-y-0.5 font-tech tabular-nums">
                      <div
                        className="font-bold"
                        style={{
                          color: summary.isComplete
                            ? "var(--status-approved)"
                            : "var(--text-primary)",
                        }}
                      >
                        {summary.approved} / {summary.target}
                      </div>
                      {summary.projected > 0 && (
                        <div
                          className="text-xs"
                          style={{ color: "var(--status-pending)" }}
                        >
                          +{summary.projected} signed up
                        </div>
                      )}
                      {summary.submission && (
                        <a
                          href={`/api/requirements/submission?id=${encodeURIComponent(summary.submission.id)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold uppercase hover:underline"
                          style={{ color: "var(--brand-ieee-blue)" }}
                          title={summary.submission.file_name}
                        >
                          <FileText className="h-3.5 w-3.5" aria-hidden={true} />
                          <span>View PDF</span>
                        </a>
                      )}
                    </div>
                  )}
                </td>
              ))}
            </tr>
          ))}

          {filteredRows.length === 0 && (
            <tr>
              <td
                data-empty="true"
                colSpan={2 + categories.length}
                className="px-4 py-10 text-center text-sm"
                style={{ color: "var(--text-muted)" }}
              >
                No members found in this track for {activeSemester.name}.
              </td>
            </tr>
          )}
        </tbody>
      </ResponsiveDataTable>

      {/* Award Ad-Hoc Officer Credit Form */}
      {canEdit && rows.length > 0 && categories.length > 0 && (
        <form
          onSubmit={handleAwardAdhoc}
          className="border p-5 space-y-4"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <input type="hidden" name="semester_id" value={activeSemester.id} />
          <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider">
            <Award className="h-4 w-4" aria-hidden="true" />
            <span>Award Ad-Hoc Officer Credit</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Select
              name="profile_id"
              required
              aria-label="Member receiving ad-hoc credit"
              className="w-full text-xs"
            >
              <option value="">Select Member...</option>
              {rows.map((r) => (
                <option key={r.profile.id} value={r.profile.id}>
                  {r.profile.full_name || r.profile.email}
                </option>
              ))}
            </Select>

            <Select
              name="requirement_category_id"
              required
              aria-label="Requirement category for ad-hoc credit"
              className="w-full text-xs"
            >
              <option value="">Select Category...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>

            <input
              name="credits"
              type="number"
              step="0.25"
              required
              aria-label="Number of ad-hoc credits"
              defaultValue="1"
              placeholder="Credits"
              className="min-h-[44px] border px-3 font-tech text-sm tabular-nums"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            />

            <input
              name="reason"
              type="text"
              required
              aria-label="Reason for awarding ad-hoc credit"
              placeholder="Reason (e.g., Outside outreach)"
              className="min-h-[44px] border px-3 text-sm lg:col-span-2"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
          >
            Award Ad-Hoc Credit
          </button>
        </form>
      )}
      {confirmDialog}
    </div>
  );
}
