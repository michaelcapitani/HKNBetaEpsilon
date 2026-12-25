"use client";

import * as React from "react";
import {
  Archive,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileDown,
  Link2,
  XCircle,
} from "lucide-react";
import {
  SEEKING_LABELS,
  type RecruiterResumeEntry,
  type RecruiterShareLinkRow,
  type SeekingType,
} from "@/lib/resumes/types";
import { StatusLabel } from "@/components/ui/status-label";
import {
  createRecruiterLinkAction,
  revokeRecruiterLinkAction,
} from "@/app/admin/resumes/actions";

export interface RecruiterLinkAnalytics {
  views: number;
  singleDownloads: number;
  zipDownloads: number;
  lastActivityAt: string | null;
}

interface ResumesConsoleProps {
  resumes: RecruiterResumeEntry[];
  shareLinks: RecruiterShareLinkRow[];
  analyticsByLinkId?: Record<string, RecruiterLinkAnalytics>;
}

const EMPTY_ANALYTICS: RecruiterLinkAnalytics = {
  views: 0,
  singleDownloads: 0,
  zipDownloads: 0,
  lastActivityAt: null,
};

export function ResumesConsole({
  resumes,
  shareLinks,
  analyticsByLinkId = {},
}: ResumesConsoleProps) {
  const [majorFilter, setMajorFilter] = React.useState("all");
  const [seekingFilter, setSeekingFilter] = React.useState("all");
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();
  const [origin, setOrigin] = React.useState("");

  React.useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const majors = React.useMemo(() => {
    const s = new Set<string>();
    for (const r of resumes) if (r.major) s.add(r.major);
    return Array.from(s).sort();
  }, [resumes]);

  const filteredResumes = React.useMemo(() => {
    return resumes.filter((r) => {
      if (majorFilter !== "all" && r.major !== majorFilter) return false;
      if (seekingFilter !== "all" && r.seeking_type !== seekingFilter)
        return false;
      return true;
    });
  }, [resumes, majorFilter, seekingFilter]);

  function handleCreateLink(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await createRecruiterLinkAction(formData);
      setBanner(res);
      if (res.ok) form.reset();
    });
  }

  function handleRevoke(linkId: string) {
    if (!window.confirm("Revoke this recruiter link immediately?")) return;
    startTransition(async () => {
      const res = await revokeRecruiterLinkAction(linkId);
      setBanner(res);
    });
  }

  async function handleCopyLink(id: string, token: string) {
    const url = `${origin}/recruiter/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setBanner({ ok: false, message: "Could not copy link automatically." });
    }
  }

  function escapeCsvCell(value: string | number | null | undefined): string {
    let str = String(value ?? "");
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function handleExportMetadataCsv() {
    const headers = [
      "Full Name",
      "Email",
      "Membership Status",
      "Major",
      "Graduation Term",
      "Seeking Type",
      "GPA",
      "Focus Areas",
      "LinkedIn URL",
      "GitHub URL",
      "Resume File",
      "Updated At",
    ];
    const lines = [headers.map(escapeCsvCell).join(",")];
    for (const r of filteredResumes) {
      lines.push(
        [
          r.full_name,
          r.email,
          r.membership_status,
          r.major ?? "",
          r.grad_term ?? "",
          SEEKING_LABELS[r.seeking_type],
          r.gpa_display ?? "",
          (r.focus_areas ?? []).join("; "),
          r.linkedin_url ?? "",
          r.github_url ?? "",
          r.file_name,
          r.updated_at,
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }
    const csv = `${lines.join("\r\n")}\r\n`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "hkn-resume-book-metadata.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const engagementTotals = React.useMemo(() => {
    let views = 0;
    let singleDownloads = 0;
    let zipDownloads = 0;
    let activeLinks = 0;
    const now = Date.now();
    for (const link of shareLinks) {
      const isRevoked = Boolean(link.revoked_at);
      const isExpired = new Date(link.expires_at).getTime() <= now;
      if (!isRevoked && !isExpired) activeLinks += 1;
      const stats = analyticsByLinkId[link.id];
      if (stats) {
        views += stats.views;
        singleDownloads += stats.singleDownloads;
        zipDownloads += stats.zipDownloads;
      }
    }
    return { views, singleDownloads, zipDownloads, activeLinks };
  }, [shareLinks, analyticsByLinkId]);

  const zipHref = `/api/resumes/zip?major=${encodeURIComponent(majorFilter)}&seeking=${encodeURIComponent(seekingFilter)}`;

  return (
    <div className="space-y-10">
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
            className="font-tech text-xs font-bold uppercase underline"
            style={{ color: "var(--text-muted)" }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Recruiter Share Links Section */}
      <div className="grid gap-8 lg:grid-cols-2">
        <form
          onSubmit={handleCreateLink}
          className="border p-5 space-y-4 self-start"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div className="flex items-center gap-2 font-tech text-xs font-bold uppercase tracking-wider">
            <Link2 className="h-4 w-4" aria-hidden="true" />
            <span>Generate Expiring Recruiter Link</span>
          </div>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Recruiters open this URL directly (zero login required) to filter
            opted-in résumés and download a ZIP packet.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="rec-company"
                className="block font-tech text-xs font-bold uppercase"
                style={{ color: "var(--text-muted)" }}
              >
                Company Name *
              </label>
              <input
                id="rec-company"
                name="company_name"
                type="text"
                required
                placeholder="e.g., NVIDIA, Apple, Ford"
                className="min-h-[44px] w-full border px-3 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                }}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="rec-days"
                className="block font-tech text-xs font-bold uppercase"
                style={{ color: "var(--text-muted)" }}
              >
                Expires In
              </label>
              <div className="relative">
                <select
                  id="rec-days"
                  name="expires_days"
                  defaultValue="30"
                  className="min-h-[44px] w-full appearance-none border pl-3 pr-10 text-sm"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="7">7 Days</option>
                  <option value="14">14 Days</option>
                  <option value="30">30 Days</option>
                  <option value="90">90 Days</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="rec-label"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              Internal Label (Optional)
            </label>
            <input
              id="rec-label"
              name="label"
              type="text"
              placeholder="e.g., Fall 2026 EECS Career Fair Sponsor"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
          >
            Create Share Link
          </button>
        </form>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-editorial text-2xl tabular-nums">
              Issued Recruiter Links ({shareLinks.length})
            </h2>
          </div>

          <div
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            aria-label="Total recruiter engagement metrics"
          >
            <div
              className="border px-3 py-2.5"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <div
                className="flex items-center gap-1.5 font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Views</span>
              </div>
              <div className="font-tech text-lg font-bold tabular-nums">
                {engagementTotals.views}
              </div>
            </div>

            <div
              className="border px-3 py-2.5"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <div
                className="flex items-center gap-1.5 font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                <FileDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>PDFs</span>
              </div>
              <div className="font-tech text-lg font-bold tabular-nums">
                {engagementTotals.singleDownloads}
              </div>
            </div>

            <div
              className="border px-3 py-2.5"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <div
                className="flex items-center gap-1.5 font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                <Archive className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>ZIPs</span>
              </div>
              <div className="font-tech text-lg font-bold tabular-nums">
                {engagementTotals.zipDownloads}
              </div>
            </div>

            <div
              className="border px-3 py-2.5"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <div
                className="flex items-center gap-1.5 font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Active</span>
              </div>
              <div className="font-tech text-lg font-bold tabular-nums">
                {engagementTotals.activeLinks}
              </div>
            </div>
          </div>

          <div
            className="divide-y border"
            style={{ borderColor: "var(--border-rule)" }}
          >
            {shareLinks.map((link) => {
              const isRevoked = Boolean(link.revoked_at);
              const isExpired = new Date(link.expires_at).getTime() <= Date.now();
              const isActive = !isRevoked && !isExpired;
              const stats = analyticsByLinkId[link.id] ?? EMPTY_ANALYTICS;
              const lastActiveLabel = stats.lastActivityAt
                ? new Date(stats.lastActivityAt).toLocaleString("en-US", {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })
                : "No activity yet";

              return (
                <div key={link.id} className="p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm">
                        {link.company_name}
                      </div>
                      <div
                        className="font-tech text-xs"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {link.label ? `${link.label} · ` : ""}
                        Expires{" "}
                        {new Date(link.expires_at).toLocaleDateString("en-US")}
                      </div>
                    </div>

                    <StatusLabel
                      tone={isActive ? "approved" : "alert"}
                      label={
                        isRevoked
                          ? "Revoked"
                          : isExpired
                            ? "Expired"
                            : "Active"
                      }
                    />
                  </div>

                  {/* Per-link Engagement / ROI Summary */}
                  <div
                    className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border px-3 py-2 font-tech text-xs"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <strong>{stats.views}</strong>{" "}
                      {stats.views === 1 ? "view" : "views"}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <FileDown
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <strong>{stats.singleDownloads}</strong> PDF{" "}
                      {stats.singleDownloads === 1 ? "dl" : "dls"}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Archive
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <strong>{stats.zipDownloads}</strong> ZIP{" "}
                      {stats.zipDownloads === 1 ? "dl" : "dls"}
                    </span>
                    <span
                      className="inline-flex items-center gap-1"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <Clock
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{lastActiveLabel}</span>
                    </span>
                  </div>

                  {isActive && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleCopyLink(link.id, link.token)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-ui text-xs font-bold uppercase"
                        style={{ borderColor: "var(--border-rule)" }}
                      >
                        {copiedId === link.id ? (
                          <>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Copy URL</span>
                          </>
                        )}
                      </button>

                      <a
                        href={`/recruiter/${link.token}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-ui text-xs font-bold uppercase"
                        style={{
                          borderColor: "var(--border-rule)",
                          color: "var(--brand-ieee-blue)",
                        }}
                      >
                        <span>Preview</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>

                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleRevoke(link.id)}
                        className="inline-flex min-h-[44px] items-center border px-3 font-ui text-xs font-bold uppercase disabled:opacity-50"
                        style={{
                          borderColor: "var(--brand-scarlet)",
                          color: "var(--brand-scarlet)",
                        }}
                      >
                        Revoke
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {shareLinks.length === 0 && (
              <p
                className="p-6 text-center text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                No recruiter links generated yet.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Opted-In Resumes Book */}
      <div
        className="space-y-4 border-t pt-8"
        style={{ borderColor: "var(--border-rule)" }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-editorial text-2xl tabular-nums">
            Opted-In Résumés ({filteredResumes.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <select
                aria-label="Filter by major"
                value={majorFilter}
                onChange={(e) => setMajorFilter(e.target.value)}
                className="min-h-[44px] appearance-none border pl-3 pr-10 text-xs"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">All Majors</option>
                {majors.map((m) => (
                  <option key={m} value={m}>
                    {m}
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
                aria-label="Filter by seeking type"
                value={seekingFilter}
                onChange={(e) => setSeekingFilter(e.target.value)}
                className="min-h-[44px] appearance-none border pl-3 pr-10 text-xs"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">All Seeking Types</option>
                {(Object.keys(SEEKING_LABELS) as SeekingType[]).map((key) => (
                  <option key={key} value={key}>
                    {SEEKING_LABELS[key]}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              />
            </div>

            {filteredResumes.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleExportMetadataCsv}
                  className="inline-flex min-h-[44px] items-center gap-2 border px-4 font-ui text-xs font-bold uppercase tracking-wider hover:bg-[var(--bg-surface)]"
                  style={{
                    borderColor: "var(--border-rule)",
                    color: "var(--text-primary)",
                  }}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Export Metadata CSV</span>
                </button>
                <a
                  href={zipHref}
                  className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] tabular-nums"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Download ZIP ({filteredResumes.length})</span>
                </a>
              </>
            )}
          </div>
        </div>

        <div
          className="divide-y border"
          style={{ borderColor: "var(--border-rule)" }}
        >
          {filteredResumes.map((r) => (
            <div
              key={r.profile_id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="font-semibold text-sm">{r.full_name}</div>
                <div
                  className="font-tech text-xs"
                  style={{ color: "var(--text-muted)" }}
                >
                  {r.major ?? "EECS"}
                  {r.grad_term ? ` · Class of ${r.grad_term}` : ""} ·{" "}
                  {SEEKING_LABELS[r.seeking_type]}
                  {r.gpa_display ? ` · GPA ${r.gpa_display}` : ""}
                </div>
              </div>

              <a
                href={`/api/resumes/download?profileId=${r.profile_id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center border px-4 font-ui text-xs font-bold uppercase"
                style={{
                  borderColor: "var(--border-rule)",
                  color: "var(--brand-ieee-blue)",
                }}
              >
                View PDF →
              </a>
            </div>
          ))}

          {filteredResumes.length === 0 && (
            <p
              className="p-8 text-center text-sm"
              style={{ color: "var(--text-muted)" }}
            >
              No opted-in résumés match the current filters yet. Members can
              upload their PDF and opt in from /profile.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
