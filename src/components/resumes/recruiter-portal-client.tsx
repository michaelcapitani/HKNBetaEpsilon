"use client";

import * as React from "react";
import { ChevronDown, Download, ExternalLink, Mail, Search } from "lucide-react";
import {
  SEEKING_LABELS,
  type PublicRecruiterResumeEntry,
  type SeekingType,
} from "@/lib/resumes/types";

interface RecruiterPortalClientProps {
  token: string;
  resumes: PublicRecruiterResumeEntry[];
}

export function RecruiterPortalClient({
  token,
  resumes,
}: RecruiterPortalClientProps) {
  const [query, setQuery] = React.useState("");
  const [majorFilter, setMajorFilter] = React.useState("all");
  const [seekingFilter, setSeekingFilter] = React.useState("all");
  const [gradFilter, setGradFilter] = React.useState("all");

  const majors = React.useMemo(() => {
    const s = new Set<string>();
    for (const r of resumes) if (r.major) s.add(r.major);
    return Array.from(s).sort();
  }, [resumes]);

  const gradTerms = React.useMemo(() => {
    const s = new Set<string>();
    for (const r of resumes) if (r.grad_term) s.add(r.grad_term);
    return Array.from(s).sort();
  }, [resumes]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return resumes.filter((r) => {
      if (majorFilter !== "all" && r.major !== majorFilter) return false;
      if (seekingFilter !== "all" && r.seeking_type !== seekingFilter)
        return false;
      if (gradFilter !== "all" && r.grad_term !== gradFilter) return false;
      if (!q) return true;
      return (
        r.full_name.toLowerCase().includes(q) ||
        (r.major ?? "").toLowerCase().includes(q) ||
        (r.focus_areas ?? []).some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [resumes, query, majorFilter, seekingFilter, gradFilter]);

  const zipUrl = `/api/resumes/zip?token=${encodeURIComponent(token)}&major=${encodeURIComponent(majorFilter)}&seeking=${encodeURIComponent(seekingFilter)}`;

  return (
    <div className="space-y-6">
      {/* Filter & ZIP Download Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: "var(--text-muted)" }}
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search candidates by name, major, or focus area..."
            aria-label="Search candidates"
            className="min-h-[44px] w-full border pl-10 pr-3 text-sm"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
            }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {majors.length > 0 && (
            <div className="relative w-full sm:w-auto">
              <select
                aria-label="Filter by major"
                value={majorFilter}
                onChange={(e) => setMajorFilter(e.target.value)}
                className="min-h-[44px] w-full appearance-none border px-3 pr-10 text-xs sm:w-auto"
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
          )}

          <div className="relative w-full sm:w-auto">
            <select
              aria-label="Filter by seeking type"
              value={seekingFilter}
              onChange={(e) => setSeekingFilter(e.target.value)}
              className="min-h-[44px] w-full appearance-none border px-3 pr-10 text-xs sm:w-auto"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            >
              <option value="all">All Role Types</option>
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

          {gradTerms.length > 0 && (
            <div className="relative w-full sm:w-auto">
              <select
                aria-label="Filter by graduation term"
                value={gradFilter}
                onChange={(e) => setGradFilter(e.target.value)}
                className="min-h-[44px] w-full appearance-none border px-3 pr-10 text-xs tabular-nums sm:w-auto"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">All Grad Terms</option>
                {gradTerms.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              />
            </div>
          )}

          {filtered.length > 0 && (
            <a
              href={zipUrl}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white tabular-nums transition-colors hover:bg-[#001B3A] sm:w-auto"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download ZIP ({filtered.length})</span>
            </a>
          )}
        </div>
      </div>

      {/* Candidate Ledger */}
      <div
        className="divide-y border-t border-b"
        style={{ borderColor: "var(--border-rule)" }}
      >
        {filtered.map((candidate) => (
          <div
            key={candidate.profile_id}
            className="flex flex-col gap-4 py-5 lg:flex-row lg:items-center lg:justify-between"
          >
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-base">
                  {candidate.full_name}
                </span>
                <span
                  className="border px-2 py-0.5 font-tech text-xs uppercase"
                  style={{
                    borderColor: "var(--brand-ieee-blue)",
                    color: "var(--brand-ieee-blue)",
                  }}
                >
                  {SEEKING_LABELS[candidate.seeking_type]}
                </span>
                {candidate.gpa_display && (
                  <span
                    className="font-tech text-xs tabular-nums"
                    style={{ color: "var(--text-muted)" }}
                  >
                    GPA {candidate.gpa_display}
                  </span>
                )}
              </div>

              <div
                className="font-tech text-xs tabular-nums"
                style={{ color: "var(--text-secondary)" }}
              >
                {candidate.major ?? "EECS"}
                {candidate.grad_term ? ` · Class of ${candidate.grad_term}` : ""}
              </div>

              {candidate.focus_areas && candidate.focus_areas.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {candidate.focus_areas.map((area) => (
                    <span
                      key={area}
                      className="border px-2 py-0.5 font-tech text-xs"
                      style={{ borderColor: "var(--border-rule)" }}
                    >
                      {area}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={`mailto:${candidate.email}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-tech text-xs font-semibold"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Email</span>
              </a>

              {candidate.linkedin_url && (
                <a
                  href={candidate.linkedin_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1 border px-3 font-tech text-xs font-semibold"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  <span>LinkedIn</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}

              <a
                href={`/api/resumes/download?profileId=${candidate.profile_id}&token=${encodeURIComponent(token)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>PDF</span>
              </a>
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <p
            className="py-12 text-center text-sm"
            style={{ color: "var(--text-muted)" }}
          >
            No opted-in candidates match the current filters.
          </p>
        )}
      </div>
    </div>
  );
}
