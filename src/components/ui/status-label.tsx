import * as React from "react";
import { Check, Clock, AlertCircle, Minus, Info } from "lucide-react";
import { cn } from "@/lib/utils";

export type StatusTone = "approved" | "pending" | "alert" | "info" | "neutral";

interface StatusLabelProps {
  tone: StatusTone;
  label: string;
  className?: string;
}

const TONE_META: Record<
  StatusTone,
  { colorVar: string; Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }> }
> = {
  approved: { colorVar: "var(--status-approved)", Icon: Check },
  pending: { colorVar: "var(--status-pending)", Icon: Clock },
  alert: { colorVar: "var(--status-alert)", Icon: AlertCircle },
  info: { colorVar: "var(--brand-ieee-blue)", Icon: Info },
  neutral: { colorVar: "var(--text-muted)", Icon: Minus },
};

/**
 * Accessible status indicator — pairs explicit icon + uppercase mono label with IEEE-HKN color tokens
 * so color is never the sole cue (WCAG 2.1 SC 1.4.1).
 */
export function StatusLabel({ tone, label, className }: StatusLabelProps) {
  const { colorVar, Icon } = TONE_META[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-tech text-xs font-bold uppercase tracking-wider",
        className
      )}
      style={{ color: colorVar }}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
      <span>{label}</span>
    </span>
  );
}
