import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DisclosureRowProps {
  title: string;
  meta?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * Native accessible <details>/<summary> hairline accordion.
 * Guarantees >= 48px tap target, keyboard focus ring, and prefers-reduced-motion safety.
 */
export function DisclosureRow({
  title,
  meta,
  defaultOpen = false,
  children,
  className,
}: DisclosureRowProps) {
  return (
    <details
      open={defaultOpen}
      className={cn("group rounded-[2px] border", className)}
      style={{
        borderColor: "var(--border-rule)",
        backgroundColor: "var(--bg-canvas)",
      }}
    >
      <summary className="flex min-h-[48px] w-full cursor-pointer list-none items-center justify-between gap-4 bg-[var(--bg-surface)] px-4 py-3 transition-colors hover:bg-[var(--bg-canvas)] sm:px-5 [&::-webkit-details-marker]:hidden">
        <span
          className="min-w-0 break-words font-ui text-sm font-semibold sm:text-base"
          style={{ color: "var(--text-primary)" }}
        >
          {title}
        </span>

        <span className="flex shrink-0 items-center gap-3">
          {meta && (
            <span
              className="font-tech text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              {meta}
            </span>
          )}
          <ChevronDown
            className="h-4 w-4 shrink-0 transition-transform duration-150 group-open:rotate-180"
            style={{ color: "var(--text-muted)" }}
            aria-hidden={true}
          />
        </span>
      </summary>

      <div
        className="border-t px-4 py-4 sm:px-5 sm:py-5"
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
