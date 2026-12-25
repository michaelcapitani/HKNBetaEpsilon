"use client";

import * as React from "react";
import { Check, Copy, Download, Maximize2, X } from "lucide-react";
import {
  buildShiftCheckinUrl,
  generateQrDataUrl,
  generateQrSvg,
} from "@/lib/events/qr";
import { useFocusTrap } from "@/lib/a11y/use-focus-trap";

interface QrProjectorCardProps {
  eventId: string;
  eventTitle: string;
  shiftId: string;
  shiftLabel: string;
  checkinCode: string;
}

export function QrProjectorCard({
  eventId,
  eventTitle,
  shiftId,
  shiftLabel,
  checkinCode,
}: QrProjectorCardProps) {
  const [origin, setOrigin] = React.useState("");
  const [qrDataUrl, setQrDataUrl] = React.useState<string | null>(null);
  const [projectorOpen, setProjectorOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const closeBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const triggerBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const modalRef = React.useRef<HTMLDivElement | null>(null);

  const closeProjector = React.useCallback(() => setProjectorOpen(false), []);
  useFocusTrap(projectorOpen, modalRef, closeProjector, triggerBtnRef);

  React.useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const checkinUrl = React.useMemo(() => {
    if (!origin) return "";
    return buildShiftCheckinUrl(origin, eventId, shiftId, checkinCode);
  }, [origin, eventId, shiftId, checkinCode]);

  React.useEffect(() => {
    if (!checkinUrl) return;
    let active = true;
    generateQrDataUrl(checkinUrl, 400)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [checkinUrl]);

  async function handleCopy() {
    if (!checkinUrl) return;
    try {
      await navigator.clipboard.writeText(checkinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback: ignore if clipboard blocked
    }
  }

  async function handleDownloadSvg() {
    if (!checkinUrl) return;
    const svg = await generateQrSvg(checkinUrl);
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hkn-checkin-${checkinCode}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <div
        className="border p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="flex items-center gap-4">
          <div
            className="flex h-28 w-28 shrink-0 items-center justify-center border bg-white p-1.5"
            style={{ borderColor: "var(--border-rule)" }}
          >
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt={`Scannable check-in QR code for ${eventTitle} (${shiftLabel})`}
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="font-tech text-xs text-[#475569]">
                QR...
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="font-tech text-xs font-bold uppercase tracking-wider">
              Scannable Check-In QR &amp; Code
            </div>
            <code className="block font-tech text-2xl font-bold tracking-[0.2em] tabular-nums">
              {checkinCode}
            </code>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Project on screen or paste SVG into slides.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 sm:flex-col sm:items-stretch">
          <button
            ref={triggerBtnRef}
            type="button"
            onClick={() => setProjectorOpen(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 bg-[#002855] px-4 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Projector Mode</span>
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 border px-3 font-ui text-xs font-bold uppercase"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
              }}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadSvg}
              aria-label="Download QR code as SVG"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 border px-3 font-ui text-xs font-bold uppercase"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
              }}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>SVG</span>
            </button>
          </div>
        </div>
      </div>

      {/* Fullscreen High-Contrast Projector Modal */}
      {projectorOpen && (
        <div
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-projector-title"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#002855] p-6 text-white"
        >
          <button
            ref={closeBtnRef}
            type="button"
            onClick={() => setProjectorOpen(false)}
            aria-label="Close projector mode"
            className="absolute right-6 top-6 inline-flex min-h-[48px] items-center gap-2 border border-white/30 px-4 font-ui text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10"
          >
            <X className="h-5 w-5" aria-hidden="true" />
            <span>Close (Esc)</span>
          </button>

          <div className="max-w-xl w-full text-center space-y-6">
            <div className="space-y-1">
              <div className="font-tech text-xs font-bold uppercase tracking-[0.25em] text-[#FFC72C]">
                IEEE-Eta Kappa Nu · Beta Epsilon Check-In
              </div>
              <h2
                id="qr-projector-title"
                className="font-editorial text-3xl sm:text-4xl font-normal"
              >
                {eventTitle}
              </h2>
              <div className="font-tech text-sm text-slate-200">
                {shiftLabel}
              </div>
            </div>

            <div className="mx-auto flex h-64 w-64 sm:h-96 sm:w-96 items-center justify-center border-4 border-[#FFC72C] bg-white p-4">
              {qrDataUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrDataUrl}
                  alt={`Full-screen check-in QR code for ${eventTitle}`}
                  className="h-full w-full object-contain"
                />
              )}
            </div>

            <div className="space-y-1">
              <div className="font-tech text-xs uppercase tracking-widest text-slate-300">
                Scan with Phone Camera or Enter Code
              </div>
              <code className="block font-tech text-2xl sm:text-4xl font-bold tracking-[0.2em] sm:tracking-[0.3em] text-[#FFC72C]">
                {checkinCode}
              </code>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
