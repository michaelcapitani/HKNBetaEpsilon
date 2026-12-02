import * as React from "react";
import { cn } from "@/lib/utils";
import { StatusLabel } from "./status-label";

interface DualProgressBarProps {
  title: string;
  approved: number;
  projected: number;
  target: number;
  unit: string;
  helperText?: string;
  action?: React.ReactNode;
  className?: string;
}

export function DualProgressBar({
  title,
  approved,
  projected,
  target,
  unit,
  helperText,
  action,
  className,
}: DualProgressBarProps) {
  const safeTarget = Math.max(target, 0.01);
  const approvedPct = Math.min(100, (approved / safeTarget) * 100);
  const remainingPct = Math.max(0, 100 - approvedPct);
  const projectedPct = Math.min(remainingPct, (projected / safeTarget) * 100);
  const isComplete = approved >= target;
  const isOnTrack = !isComplete && approved + projected >= target;

  const ariaLabel = `${title}: ${approved} of ${target} ${unit} approved${
    projected > 0 ? `, plus ${projected} ${unit} signed up` : ""
  }`;

  return (
    <div className={cn("py-5 space-y-2.5", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-ui text-base font-bold">{title}</h3>
        <div className="flex flex-wrap items-center gap-3">
          {isComplete ? (
            <StatusLabel
              tone="approved"
              label={`${approved} / ${target} ${unit} complete`}
            />
          ) : (
            <>
              <span
                className="font-tech text-xs font-bold uppercase"
                style={{ color: "var(--status-approved)" }}
              >
                {approved} / {target} {unit} approved
              </span>
              {projected > 0 && (
                <StatusLabel
                  tone="pending"
                  label={`+${projected} signed up${isOnTrack ? " (on track)" : ""}`}
                />
              )}
            </>
          )}
        </div>
      </div>

      <div
        className="flex h-3 w-full overflow-hidden"
        style={{ backgroundColor: "var(--border-rule)" }}
        role="progressbar"
        aria-valuenow={Math.round(approvedPct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={ariaLabel}
      >
        {approvedPct > 0 && (
          <div
            className="h-full transition-[width] duration-200"
            style={{ width: `${approvedPct}%`, backgroundColor: "var(--bar-approved)" }}
          />
        )}
        {projectedPct > 0 && (
          <div
            className="h-full transition-[width] duration-200"
            style={{ width: `${projectedPct}%`, background: "var(--bar-projected)" }}
          />
        )}
      </div>

      {(helperText || action) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          {helperText && (
            <span style={{ color: "var(--text-muted)" }}>{helperText}</span>
          )}
          {action}
        </div>
      )}
    </div>
  );
}
