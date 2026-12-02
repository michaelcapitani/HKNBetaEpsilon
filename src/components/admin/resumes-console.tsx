"use client";

import * as React from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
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

interface ResumesConsoleProps {
  resumes: RecruiterResumeEntry[];
  shareLinks: RecruiterShareLinkRow[];
}

export function ResumesConsole({ resumes, shareLinks }: ResumesConsoleProps) {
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
              <select
                id="rec-days"
                name="expires_days"
                defaultValue="30"
                className="min-h-[44px] w-full border px-3 text-sm"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                }}
              >
                <option value="7">7 Days</option>
                <option value="14">14 Days</option>
                <option value="30">30 Days</option>
                <option value="90">90 Days</option>
              </select>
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
            className="inline-flex min-h-[44px] items-center px-5 font-ui text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
            style={{
              backgroundColor: "#002855",
              borderBottom: "3px solid #FFC72C",
            }}
          >
            Create Share Link
          </button>
        </form>

        <div className="space-y-3">
          <h2 className="font-editorial text-2xl">
            Issued Recruiter Links ({shareLinks.length})
          </h2>
          <div
            className="divide-y border"
            style={{ borderColor: "var(--border-rule)" }}
          >
            {shareLinks.map((link) => {
              const isRevoked = Boolean(link.revoked_at);
              const isExpired = new Date(link.expires_at).getTime() <= Date.now();
              const isActive = !isRevoked && !isExpired;

              return (
                <div key={link.id} className="p-4 space-y-2">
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
          <h2 className="font-editorial text-2xl">
            Opted-In Résumés ({filteredResumes.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by major"
              value={majorFilter}
              onChange={(e) => setMajorFilter(e.target.value)}
              className="min-h-[44px] border px-3 text-xs"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            >
              <option value="all">All Majors</option>
              {majors.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by seeking type"
              value={seekingFilter}
              onChange={(e) => setSeekingFilter(e.target.value)}
              className="min-h-[44px] border px-3 text-xs"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            >
              <option value="all">All Seeking Types</option>
              {(Object.keys(SEEKING_LABELS) as SeekingType[]).map((key) => (
                <option key={key} value={key}>
                  {SEEKING_LABELS[key]}
                </option>
              ))}
            </select>

            {filteredResumes.length > 0 && (
              <a
                href={zipHref}
                className="inline-flex min-h-[44px] items-center gap-2 px-4 font-ui text-xs font-bold uppercase tracking-wider text-white"
                style={{
                  backgroundColor: "#002855",
                  borderBottom: "3px solid #FFC72C",
                }}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download ZIP ({filteredResumes.length})</span>
              </a>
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
