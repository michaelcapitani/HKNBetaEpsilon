import * as React from "react";
import { cn } from "@/lib/utils";

interface HairlineSectionProps {
  id?: string;
  eyebrow?: string;
  eyebrowTone?: "blue" | "scarlet" | "gold";
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  surface?: "canvas" | "alt";
}

export function HairlineSection({
  id,
  eyebrow,
  eyebrowTone = "blue",
  title,
  action,
  children,
  className,
  surface = "canvas",
}: HairlineSectionProps) {
  const eyebrowColor =
    eyebrowTone === "scarlet"
      ? "var(--brand-scarlet)"
      : eyebrowTone === "gold"
        ? "var(--brand-gold-ink)"
        : "var(--brand-ieee-blue)";

  return (
    <section
      id={id}
      className={cn("border-b", className)}
      style={{
        borderColor: "var(--border-rule)",
        backgroundColor:
          surface === "alt" ? "var(--bg-surface)" : "var(--bg-canvas)",
      }}
    >
      <div className="mx-auto w-full max-w-[1680px] px-4 sm:px-6 lg:px-10 py-10 sm:py-12 space-y-6">
        {(eyebrow || title || action) && (
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              {eyebrow && (
                <div
                  className="font-tech text-xs font-bold uppercase tracking-widest"
                  style={{ color: eyebrowColor }}
                >
                  {eyebrow}
                </div>
              )}
              {title && (
                <h2 className="font-editorial text-2xl sm:text-3xl font-normal">
                  {title}
                </h2>
              )}
            </div>
            {action}
          </div>
        )}
        {children}
      </div>
    </section>
  );
}

export interface LedgerRow {
  id: string;
  primary: React.ReactNode;
  secondary?: React.ReactNode;
  meta?: React.ReactNode;
  status?: React.ReactNode;
  accentTone?: "blue" | "gold" | "scarlet" | "none";
}

/**
 * Architectural unboxed hairline ledger that displays cleanly on desktop
 * and stacks vertically on mobile with zero horizontal table overflow.
 */
export function ResponsiveLedger({
  rows,
  emptyText = "No entries yet.",
  className,
}: {
  rows: LedgerRow[];
  emptyText?: string;
  className?: string;
}) {
  if (rows.length === 0) {
    return (
      <div
        className="border-t border-b py-10 text-center font-tech text-xs uppercase tracking-wider"
        style={{ borderColor: "var(--border-rule)", color: "var(--text-muted)" }}
      >
        {emptyText}
      </div>
    );
  }

  return (
    <div
      className={cn("border-t border-b divide-y", className)}
      style={{ borderColor: "var(--border-rule)" }}
    >
      {rows.map((row) => {
        const borderLeft =
          row.accentTone === "blue"
            ? "3px solid var(--brand-ieee-blue)"
            : row.accentTone === "gold"
              ? "3px solid var(--brand-gold)"
              : row.accentTone === "scarlet"
                ? "3px solid var(--brand-scarlet)"
                : undefined;

        return (
          <div
            key={row.id}
            className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
            style={{
              borderColor: "var(--border-rule)",
              borderLeft,
              paddingLeft: borderLeft ? "14px" : undefined,
            }}
          >
            <div className="min-w-0 space-y-0.5">
              <div className="font-ui text-sm sm:text-base font-bold">
                {row.primary}
              </div>
              {row.secondary && (
                <div className="text-xs sm:text-sm" style={{ color: "var(--text-secondary)" }}>
                  {row.secondary}
                </div>
              )}
            </div>
            {(row.meta || row.status) && (
              <div className="flex flex-wrap items-center gap-4 sm:justify-end shrink-0">
                {row.meta && (
                  <div className="font-tech text-xs" style={{ color: "var(--text-muted)" }}>
                    {row.meta}
                  </div>
                )}
                {row.status}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
