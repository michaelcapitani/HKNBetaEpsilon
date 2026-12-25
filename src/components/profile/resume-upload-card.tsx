"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  FileText,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import {
  SEEKING_LABELS,
  type MemberResumeRow,
  type SeekingType,
} from "@/lib/resumes/types";
import { StatusLabel } from "@/components/ui/status-label";
import {
  deleteOwnResumeAction,
  saveOwnResumeAction,
} from "@/app/profile/resume-actions";
import { useConfirmDialog } from "@/components/ui/confirm-dialog";

interface ResumeUploadCardProps {
  profileId: string;
  resume: MemberResumeRow | null;
}

export function ResumeUploadCard({ profileId, resume }: ResumeUploadCardProps) {
  const router = useRouter();
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();
  const { confirm, dialog: confirmDialog } = useConfirmDialog();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await saveOwnResumeAction(formData);
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  async function handleDelete() {
    const ok = await confirm({
      title: "Remove Uploaded Résumé?",
      description: "Remove your uploaded résumé PDF from the chapter book?",
      confirmLabel: "Remove PDF",
      tone: "danger",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await deleteOwnResumeAction();
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  return (
    <div
      className="border p-6 space-y-5"
      style={{
        borderColor: "var(--border-rule)",
        backgroundColor: "var(--bg-surface)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="font-tech text-xs font-bold uppercase tracking-wider">
            Corporate Résumé Book (Private PDF Storage)
          </div>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Stored in a private bucket. Only shared via expiring sponsor links
            when you explicitly opt in below.
          </p>
        </div>

        {resume ? (
          <StatusLabel
            tone={resume.opted_in ? "approved" : "neutral"}
            label={resume.opted_in ? "Opted In" : "Private Only"}
          />
        ) : (
          <StatusLabel tone="neutral" label="No PDF Uploaded" />
        )}
      </div>

      {banner && (
        <div
          role="status"
          className="flex items-center gap-2 border-l-4 px-3 py-2 text-xs"
          style={{
            backgroundColor: "var(--bg-canvas)",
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

      {resume && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 border p-3 text-xs"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--border-rule)",
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate font-tech">{resume.file_name}</span>
            <span className="font-tech tabular-nums" style={{ color: "var(--text-muted)" }}>
              ({Math.max(1, Math.round(resume.file_size_bytes / 1024))} KB)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`/api/resumes/download?profileId=${profileId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center border px-3 font-ui text-xs font-bold uppercase"
              style={{
                borderColor: "var(--border-rule)",
                color: "var(--brand-ieee-blue)",
              }}
            >
              View PDF
            </a>
            <button
              type="button"
              disabled={isPending}
              onClick={handleDelete}
              aria-label="Delete uploaded resume"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border"
              style={{
                borderColor: "var(--brand-scarlet)",
                color: "var(--brand-scarlet)",
              }}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1">
            <label
              htmlFor="resume-pdf"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              {resume ? "Replace PDF (Optional)" : "Upload Resume PDF *"}
            </label>
            <input
              id="resume-pdf"
              name="resume_pdf"
              type="file"
              accept="application/pdf,.pdf"
              required={!resume}
              className="min-h-[44px] w-full border p-2 text-xs"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="resume-seeking"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              Seeking
            </label>
            <select
                id="resume-seeking"
                name="seeking_type"
                defaultValue={resume?.seeking_type ?? "internship"}
                className="min-h-[44px] w-full select-clean border px-3 pr-10 text-xs"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              >
                {(Object.keys(SEEKING_LABELS) as SeekingType[]).map((key) => (
                  <option key={key} value={key}>
                    {SEEKING_LABELS[key]}
                  </option>
                ))}
              </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="resume-gpa"
              className="block font-tech text-xs font-bold uppercase"
              style={{ color: "var(--text-muted)" }}
            >
              GPA (Optional)
            </label>
            <input
              id="resume-gpa"
              name="gpa_display"
              type="text"
              defaultValue={resume?.gpa_display ?? ""}
              placeholder="e.g., 3.92 / 4.00"
              className="min-h-[44px] w-full border px-3 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
              }}
            />
          </div>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="resume-focus"
            className="block font-tech text-xs font-bold uppercase"
            style={{ color: "var(--text-muted)" }}
          >
            Focus Areas (comma-separated)
          </label>
          <input
            id="resume-focus"
            name="focus_areas"
            type="text"
            defaultValue={(resume?.focus_areas ?? []).join(", ")}
            placeholder="e.g., Digital IC Design, Firmware, Distributed Systems, Robotics"
            className="min-h-[44px] w-full border px-3 text-sm"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
            }}
          />
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            name="opted_in"
            defaultChecked={resume?.opted_in ?? false}
            className="mt-1 h-4 w-4 shrink-0"
          />
          <span className="text-xs leading-relaxed">
            <strong>Include my résumé in the IEEE-HKN Corporate Résumé Book.</strong>{" "}
            Sponsoring companies with an officer-issued expiring link will be
            able to view and download my PDF.
          </span>
        </label>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-50"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span>{isPending ? "Saving..." : "Save Résumé & Preferences"}</span>
        </button>
      </form>
      {confirmDialog}
    </div>
  );
}
