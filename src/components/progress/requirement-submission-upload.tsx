"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FileText, Trash2, Upload } from "lucide-react";
import type { RequirementSubmissionRow } from "@/lib/progress/types";
import {
  deleteRequirementSubmissionAction,
  uploadRequirementSubmissionAction,
} from "@/app/progress/actions";
import { useConfirmDialog } from "@/components/ui/confirm-dialog";

interface RequirementSubmissionUploadProps {
  semesterId: string;
  categoryId: string;
  categoryName: string;
  submission: RequirementSubmissionRow | null;
  verified: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function RequirementSubmissionUpload({
  semesterId,
  categoryId,
  categoryName,
  submission,
  verified,
}: RequirementSubmissionUploadProps) {
  const router = useRouter();
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [isPending, startTransition] = React.useTransition();
  const { confirm, dialog: confirmDialog } = useConfirmDialog();
  const [status, setStatus] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("semester_id", semesterId);
    formData.append("requirement_category_id", categoryId);
    formData.append("submission_pdf", file);

    setStatus(null);
    startTransition(async () => {
      const res = await uploadRequirementSubmissionAction(formData);
      setStatus(res);
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (res.ok) router.refresh();
    });
  }

  async function handleDelete() {
    const ok = await confirm({
      title: "Remove Uploaded PDF?",
      description: `Remove your uploaded PDF for "${categoryName}"? You can upload a replacement later.`,
      confirmLabel: "Remove PDF",
      tone: "danger",
    });
    if (!ok) {
      return;
    }
    setStatus(null);
    startTransition(async () => {
      const res = await deleteRequirementSubmissionAction(
        semesterId,
        categoryId
      );
      setStatus(res);
      if (res.ok) router.refresh();
    });
  }

  return (
    <div
      className="mb-3 ml-1 border p-3.5 text-xs space-y-2.5"
      style={{
        borderColor: "var(--border-rule)",
        backgroundColor: "var(--bg-surface)",
        borderLeft: submission
          ? "3px solid var(--brand-ieee-blue)"
          : "3px solid var(--brand-gold)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <FileText
            className="h-4 w-4 shrink-0"
            style={{ color: "var(--brand-ieee-blue)" }}
            aria-hidden={true}
          />
          {submission ? (
            <div className="min-w-0">
              <div className="font-ui font-semibold truncate">
                {submission.file_name}
              </div>
              <div
                className="font-tech text-xs tabular-nums"
                style={{ color: "var(--text-muted)" }}
              >
                {formatBytes(submission.file_size_bytes)} ·{" "}
                {verified
                  ? "Verified by officer"
                  : "Submitted — pending officer review"}
              </div>
            </div>
          ) : (
            <div>
              <div className="font-ui font-semibold">
                PDF Submission Required
              </div>
              <div
                className="font-tech text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                Upload your completed {categoryName} as a PDF (max 10 MB).
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {submission && (
            <a
              href={`/api/requirements/submission?id=${encodeURIComponent(submission.id)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-tech text-xs font-bold uppercase tracking-wider hover:opacity-80"
              style={{
                borderColor: "var(--brand-ieee-blue)",
                color: "var(--brand-ieee-blue)",
                backgroundColor: "var(--bg-canvas)",
              }}
            >
              View PDF
            </a>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
            disabled={isPending}
            className="sr-only"
            id={`pdf-upload-${categoryId}`}
          />
          <label
            htmlFor={`pdf-upload-${categoryId}`}
            className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 bg-[#002855] px-3 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors ${
              isPending ? "pointer-events-none opacity-50" : "hover:bg-[#001B3A]"
            }`}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden={true} />
            <span>
              {isPending
                ? "Uploading..."
                : submission
                  ? "Replace PDF"
                  : "Upload PDF"}
            </span>
          </label>

          {submission && !verified && (
            <button
              type="button"
              disabled={isPending}
              onClick={handleDelete}
              aria-label={`Remove uploaded PDF for ${categoryName}`}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border disabled:opacity-50"
              style={{
                borderColor: "var(--brand-scarlet)",
                color: "var(--brand-scarlet)",
                backgroundColor: "var(--bg-canvas)",
              }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden={true} />
            </button>
          )}
        </div>
      </div>

      {status && (
        <div
          role="status"
          className="font-tech text-xs"
          style={{
            color: status.ok ? "var(--status-approved)" : "var(--brand-scarlet)",
          }}
        >
          {status.message}
        </div>
      )}
      {confirmDialog}
    </div>
  );
}
