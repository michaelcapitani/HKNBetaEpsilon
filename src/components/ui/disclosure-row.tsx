import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface DisclosureRowProps {
  id?: string;
  label: string;
  badge?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * Native accessible <details>/<summary> hairline accordion for progressive
 * disclosure without layout clutter. Meets >= 48px touch target guidelines.
 */
export function DisclosureRow({
  id,
  label,
  badge,
  defaultOpen = false,
  children,
  className,
}: DisclosureRowProps) {
  return (
    <details
      id={id}
      open={defaultOpen}
      className={cn("group border", className)}
      style={{
        borderColor: "var(--border-rule)",
        backgroundColor: "var(--bg-surface)",
      }}
    >
      <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 font-ui text-sm font-semibold select-none transition-colors hover:bg-[var(--bg-canvas)]">
        <span className="flex min-w-0 items-center gap-2.5">
          <span style={{ color: "var(--text-primary)" }}>{label}</span>
          {badge && (
            <span
              className="border px-2 py-0.5 font-tech text-[11px] font-semibold uppercase tracking-wider"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-canvas)",
                color: "var(--text-muted)",
              }}
            >
              {badge}
            </span>
          )}
        </span>
        <ChevronDown
          className="h-4 w-4 shrink-0 transition-transform duration-150 group-open:rotate-180"
          style={{ color: "var(--brand-ieee-blue)" }}
          aria-hidden={true}
        />
      </summary>
      <div
        className="border-t px-4 py-4 sm:px-5"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-canvas)",
        }}
      >
        {children}
      </div>
    </details>
  );
}
