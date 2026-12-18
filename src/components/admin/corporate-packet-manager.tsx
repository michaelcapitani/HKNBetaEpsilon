"use client";

import { useState, useTransition } from "react";
import { ExternalLink, FileText, Trash2, Upload } from "lucide-react";
import {
  clearCorporatePacketPdfAction,
  uploadCorporatePacketPdfAction,
} from "@/app/admin/actions";

interface CorporatePacketManagerProps {
  currentUrl: string | null;
  canEdit: boolean;
}

export function CorporatePacketManager({
  currentUrl,
  canEdit,
}: CorporatePacketManagerProps) {
  const [url, setUrl] = useState<string | null>(currentUrl);
  const [status, setStatus] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus(null);

    const formData = new FormData();
    formData.append("file", file);

    startTransition(async () => {
      const res = await uploadCorporatePacketPdfAction(formData);
      if (res.ok && res.data?.publicUrl) {
        setUrl(res.data.publicUrl);
        setStatus({ tone: "ok", text: res.message });
      } else {
        setStatus({ tone: "error", text: res.message });
      }
      e.target.value = "";
    });
  }

  function handleClear() {
    setStatus(null);
    startTransition(async () => {
      const res = await clearCorporatePacketPdfAction();
      if (res.ok) {
        setUrl(null);
        setStatus({ tone: "ok", text: res.message });
      } else {
        setStatus({ tone: "error", text: res.message });
      }
    });
  }

  return (
    <div
      className="border p-6 space-y-4"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-rule)",
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <FileText
              className="h-4 w-4"
              style={{ color: "var(--brand-ieee-blue)" }}
              aria-hidden={true}
            />
            <h2 className="font-editorial text-xl">
              1-Page Corporate Sponsorship Packet (PDF)
            </h2>
          </div>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            Displayed on the public <code>/companies</code> page. When no PDF is
            uploaded, visitors see a &ldquo;Work in Progress — Request Packet&rdquo;
            link instead.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {url ? (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 border px-4 font-ui text-sm font-semibold transition-colors hover:bg-[var(--bg-canvas)]"
              style={{
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            >
              <ExternalLink className="h-4 w-4" aria-hidden={true} />
              View Live PDF
            </a>
          ) : (
            <span
              className="inline-flex min-h-[44px] items-center border px-3 font-tech text-xs font-semibold uppercase tracking-wider"
              style={{
                borderColor: "var(--border-rule)",
                color: "var(--text-secondary)",
              }}
            >
              Status: Work in Progress
            </span>
          )}

          {canEdit && (
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 bg-[#002855] px-4 font-ui text-sm font-semibold text-white transition-colors hover:bg-[#001B3A]">
              <Upload className="h-4 w-4" aria-hidden={true} />
              {isPending
                ? "Uploading..."
                : url
                  ? "Replace PDF"
                  : "Upload PDF"}
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleFileChange}
                disabled={isPending}
                className="sr-only"
              />
            </label>
          )}

          {canEdit && url && (
            <button
              type="button"
              onClick={handleClear}
              disabled={isPending}
              className="inline-flex min-h-[44px] items-center gap-1.5 border px-3 font-ui text-sm font-semibold transition-colors hover:bg-[var(--bg-canvas)] disabled:opacity-50"
              style={{
                borderColor: "var(--border-rule)",
                color: "var(--brand-scarlet)",
              }}
            >
              <Trash2 className="h-4 w-4" aria-hidden={true} />
              Reset to WIP
            </button>
          )}
        </div>
      </div>

      {status && (
        <p
          className="text-sm font-medium"
          style={{
            color:
              status.tone === "ok"
                ? "var(--status-approved)"
                : "var(--brand-scarlet)",
          }}
        >
          {status.text}
        </p>
      )}
    </div>
  );
}
