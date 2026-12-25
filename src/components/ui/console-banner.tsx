"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ConsoleBannerTone = "success" | "error" | "info";

interface ConsoleBannerProps {
  message: string;
  tone?: ConsoleBannerTone;
  action?: React.ReactNode;
  onDismiss?: () => void;
  sticky?: boolean;
  className?: string;
}

/**
 * Sticky/floating status & error banner for member/officer consoles (T1.3).
 * Uses non-color icon + border-left signaling and proper ARIA live regions.
 */
export function ConsoleBanner({
  message,
  tone = "success",
  action,
  onDismiss,
  sticky = true,
  className,
}: ConsoleBannerProps) {
  const accentColor =
    tone === "error"
      ? "var(--brand-scarlet)"
      : tone === "info"
        ? "var(--brand-gold-ink)"
        : "var(--brand-ieee-blue)";

  const Icon =
    tone === "error"
      ? AlertCircle
      : tone === "info"
        ? Info
        : CheckCircle2;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      aria-live={tone === "error" ? "assertive" : "polite"}
      className={cn(
        "flex items-center justify-between gap-3 border border-l-4 px-4 py-2.5 text-sm shadow-xs stream-reveal",
        sticky && "sticky top-[72px] z-20",
        className
      )}
      style={{
        borderColor: "var(--border-rule)",
        borderLeftColor: accentColor,
        backgroundColor: "var(--bg-surface)",
        color: "var(--text-primary)",
      }}
    >
      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
        <Icon
          className="h-4 w-4 shrink-0"
          style={{ color: accentColor }}
          aria-hidden="true"
        />
        <span className="font-ui text-sm leading-snug">{message}</span>
        {action}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="-mr-2 inline-flex h-11 w-11 shrink-0 items-center justify-center transition-colors hover:bg-[var(--bg-canvas)]"
          style={{ color: "var(--text-muted)" }}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
