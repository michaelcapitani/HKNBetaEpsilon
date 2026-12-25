"use client";

import * as React from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  ChevronDown,
  Download,
  FileText,
  Search,
  XCircle,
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
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | "complete" | "behind" | "pending_pdfs"
  >("all");
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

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
    const q = query.trim().toLowerCase();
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
  }, [rows, query, statusFilter]);

  function handleBulkPromote() {
    if (completedElecteeIds.length === 0) return;
    if (
      !window.confirm(
        `Promote ${completedElecteeIds.length} completed electee(s) to Active Member for ${activeSemester.name}?`
      )
    ) {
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
        <div
          role="status"
          className="flex items-center justify-between gap-4 border-l-4 px-4 py-3 text-sm"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: banner.ok
              ? "var(--status-approved)"
              : "var(--brand-scarlet)",
          }}
        >
          <div className="flex items-center gap-2">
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
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="inline-flex min-h-[44px] items-center px-2 font-tech text-xs font-bold uppercase underline"
            style={{ color: "var(--text-muted)" }}
          >
            Dismiss
          </button>
        </div>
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
              onClick={() => setStatusFilter(pill.key)}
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

      {/* Chapter Progress Matrix Table (Desktop) */}
      <div
        role="region"
        aria-label="Chapter progress matrix"
        tabIndex={0}
        className="hidden md:block overflow-x-auto border"
        style={{ borderColor: "var(--border-rule)" }}
      >
        <table className="w-full text-left text-xs">
          <thead
            className="border-b font-tech uppercase tracking-wider"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-muted)",
            }}
          >
            <tr>
              <th
                scope="col"
                className="sticky left-0 z-10 px-4 py-3 border-r"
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
          <tbody className="divide-y" style={{ borderColor: "var(--border-rule)" }}>
            {filteredRows.map((row) => (
              <tr key={row.profile.id}>
                <td
                  className="sticky left-0 z-10 px-4 py-3 whitespace-nowrap border-r"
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
                    className="font-tech text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {row.profile.email}
                  </div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap tabular-nums">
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
                    className="px-4 py-3 whitespace-nowrap"
                  >
                    {summary.category.unit === "checklist" ? (
                      <div className="flex flex-col items-start gap-1.5">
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
                      <div className="space-y-0.5 font-tech tabular-nums">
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
                  colSpan={2 + categories.length}
                  className="px-4 py-10 text-center text-sm"
                  style={{ color: "var(--text-muted)" }}
                >
                  No members found in this track for {activeSemester.name}.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Chapter Progress Stacked Rows (Mobile) */}
      <div
        className="md:hidden divide-y border"
        style={{ borderColor: "var(--border-rule)" }}
      >
        {filteredRows.length === 0 ? (
          <div
            className="px-4 py-10 text-center text-sm"
            style={{ color: "var(--text-muted)" }}
          >
            No members found in this track for {activeSemester.name}.
          </div>
        ) : (
          filteredRows.map((row) => (
            <div key={row.profile.id} className="p-4 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-ui text-sm font-bold truncate">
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
                </div>
                <div className="shrink-0 tabular-nums">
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
                </div>
              </div>

              <div
                className="divide-y border-t"
                style={{ borderColor: "var(--border-rule)" }}
              >
                {row.categories.map((summary) => (
                  <div
                    key={summary.category.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="font-ui font-semibold">
                        {summary.category.name}
                      </div>
                      <div
                        className="font-tech text-xs tabular-nums"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Target: {Number(summary.category.target_value)}{" "}
                        {summary.category.unit}
                      </div>
                    </div>

                    {summary.category.unit === "checklist" ? (
                      <div className="flex flex-wrap items-center gap-2">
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
                            className="inline-flex min-h-[44px] items-center gap-1 border px-3 font-tech text-xs font-semibold uppercase"
                            style={{
                              borderColor: "var(--brand-ieee-blue)",
                              color: "var(--brand-ieee-blue)",
                            }}
                            title={summary.submission.file_name}
                          >
                            <FileText className="h-3.5 w-3.5" aria-hidden={true} />
                            <span>PDF</span>
                          </a>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 font-tech tabular-nums">
                        <div className="text-right">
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
                        </div>
                        {summary.submission && (
                          <a
                            href={`/api/requirements/submission?id=${encodeURIComponent(summary.submission.id)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-[44px] items-center gap-1 border px-3 font-tech text-xs font-semibold uppercase"
                            style={{
                              borderColor: "var(--brand-ieee-blue)",
                              color: "var(--brand-ieee-blue)",
                            }}
                            title={summary.submission.file_name}
                          >
                            <FileText className="h-3.5 w-3.5" aria-hidden={true} />
                            <span>PDF</span>
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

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
            <div className="relative">
              <select
                name="profile_id"
                required
                aria-label="Member receiving ad-hoc credit"
                className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-xs"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="">Select Member...</option>
                {rows.map((r) => (
                  <option key={r.profile.id} value={r.profile.id}>
                    {r.profile.full_name || r.profile.email}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              />
            </div>

            <div className="relative">
              <select
                name="requirement_category_id"
                required
                aria-label="Requirement category for ad-hoc credit"
                className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-xs"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="">Select Category...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              />
            </div>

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
    </div>
  );
}
