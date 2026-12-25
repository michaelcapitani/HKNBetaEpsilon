import * as React from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  eyebrow?: string;
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}

/**
 * Structured, actionable Architectural Editorial empty state (T1.4).
 * Never fakes placeholder data; pairs honest copy with a concrete next step.
 */
export function EmptyState({
  eyebrow,
  title,
  description,
  action,
  icon,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 border-t border-b py-6 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
      style={{ borderColor: "var(--border-rule)" }}
    >
      <div className="flex items-start gap-3.5 min-w-0">
        {icon && (
          <div
            className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center border"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
              color: "var(--brand-ieee-blue)",
            }}
            aria-hidden="true"
          >
            {icon}
          </div>
        )}
        <div className="space-y-1 min-w-0">
          {eyebrow && (
            <div
              className="font-tech text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              {eyebrow}
            </div>
          )}
          <p className="font-ui text-sm font-semibold">{title}</p>
          <p
            className="max-w-xl text-sm leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            {description}
          </p>
        </div>
      </div>

      {action && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {action}
        </div>
      )}
    </div>
  );
}
