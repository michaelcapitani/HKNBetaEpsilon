import * as React from "react";
import { cn } from "@/lib/utils";

export interface QuickFactItem {
  label: string;
  value: string;
  hint?: string;
}

export interface QuickFactsBarProps {
  items: QuickFactItem[];
  columns?: 3 | 4;
  className?: string;
}

/**
 * Compact 2x2 (mobile) / 3- or 4-column (desktop) Architectural Editorial
 * key-value hairline strip with sharp corners and zero horizontal overflow.
 */
export function QuickFactsBar({
  items,
  columns = 4,
  className,
}: QuickFactsBarProps) {
  if (items.length === 0) {
    return null;
  }

  const desktopColsClass = columns === 3 ? "md:grid-cols-3" : "md:grid-cols-4";
  const hasOddMobileTail = items.length % 2 === 1;

  return (
    <div
      className={cn("overflow-hidden rounded-[2px] border", className)}
      style={{
        borderColor: "var(--border-rule)",
        backgroundColor: "var(--bg-surface)",
      }}
    >
      <dl className={cn("-m-px grid grid-cols-2", desktopColsClass)}>
        {items.map((item, idx) => {
          const isLastOdd = hasOddMobileTail && idx === items.length - 1;
          return (
            <div
              key={`${item.label}-${idx}`}
              className={cn(
                "min-w-0 space-y-1 break-words border-l border-t px-4 py-3.5 sm:px-5 sm:py-4",
                isLastOdd && "col-span-2 md:col-span-1"
              )}
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <dt
                className="font-tech text-[11px] font-semibold uppercase tracking-wider sm:text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                {item.label}
              </dt>
              <dd
                className="font-ui text-base font-semibold leading-snug sm:text-lg"
                style={{ color: "var(--text-primary)" }}
              >
                {item.value}
              </dd>
              {item.hint && (
                <dd
                  className="text-xs leading-snug"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {item.hint}
                </dd>
              )}
            </div>
          );
        })}
      </dl>
    </div>
  );
}
