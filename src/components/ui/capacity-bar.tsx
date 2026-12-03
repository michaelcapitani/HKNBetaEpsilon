import * as React from "react";
import { cn } from "@/lib/utils";

interface CapacityBarProps {
  filled: number;
  capacity: number;
  label?: string;
  className?: string;
}

export function CapacityBar({
  filled,
  capacity,
  label,
  className,
}: CapacityBarProps) {
  const safeCap = Math.max(capacity, 1);
  const pct = Math.min(100, Math.round((filled / safeCap) * 100));
  const isFull = filled >= capacity;
  const isNearFull = !isFull && pct >= 85;

  const barColor = isFull || isNearFull
    ? "var(--brand-scarlet)"
    : pct >= 55
      ? "var(--status-pending)"
      : "var(--brand-ieee-blue)";

  const textColor = isFull || isNearFull
    ? "var(--status-alert)"
    : pct >= 55
      ? "var(--status-pending)"
      : "var(--status-approved)";

  const readout = label ?? (isFull ? `${filled} / ${capacity} FULL` : `${filled} / ${capacity} FILLED`);

  return (
    <div className={cn("space-y-1.5", className)}>
      <div
        className="font-tech text-xs font-bold uppercase tracking-wide"
        style={{ color: textColor }}
      >
        {readout}
      </div>
      <div
        className="h-1.5 w-full overflow-hidden"
        style={{ backgroundColor: "var(--border-rule)" }}
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={readout}
      >
        <div
          className="h-full transition-[width] duration-200"
          style={{ width: `${pct}%`, backgroundColor: barColor }}
        />
      </div>
    </div>
  );
}
