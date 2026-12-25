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

      <div className="relative">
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
              style={{
                width: `${approvedPct}%`,
                backgroundColor: "var(--bar-approved)",
              }}
            />
          )}
          {projectedPct > 0 && (
            <div
              className="h-full transition-[width] duration-200"
              style={{
                width: `${projectedPct}%`,
                background: "var(--bar-projected)",
              }}
            />
          )}
        </div>
        {/* Crisp 100% target tick mark (T2.4) */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-0.5 right-0 h-4 w-[2px]"
          style={{
            backgroundColor: isComplete
              ? "var(--status-approved)"
              : "var(--text-muted)",
          }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span
          className="font-tech tabular-nums"
          style={{ color: "var(--text-muted)" }}
        >
          {Math.round(approvedPct)}% approved
          {projected > 0
            ? ` · ${Math.min(100, Math.round(approvedPct + projectedPct))}% projected`
            : ""}
          {!isComplete && target > approved
            ? ` · ${Math.max(0, Number((target - approved).toFixed(2)))} ${unit} left`
            : ""}
        </span>
        {action}
      </div>

      {helperText && (
        <div className="text-xs" style={{ color: "var(--text-muted)" }}>
          {helperText}
        </div>
      )}
    </div>
  );
}
