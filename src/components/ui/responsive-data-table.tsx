import * as React from "react";
import { cn } from "@/lib/utils";

interface ResponsiveDataTableProps {
  children: React.ReactNode;
  className?: string;
  tableClassName?: string;
  caption?: string;
  bordered?: boolean;
  /**
   * Set true when desktop cells use `md:sticky md:left-0`, disabling
   * `content-visibility: auto` on `tbody tr` at >= md so paint containment
   * does not prevent horizontal sticky pinning.
   */
  stickyFirstColumn?: boolean;
}

/**
 * Single-DOM pure-CSS responsive table primitive (P1 / P5 / T1.3).
 * Renders a semantic <table> on desktop (>= md) and stacks rows into
 * hairline-separated labeled blocks below md using td[data-label]::before,
 * avoiding duplicate DOM trees and applying content-visibility: auto on rows.
 */
export function ResponsiveDataTable({
  children,
  className,
  tableClassName,
  caption,
  bordered = true,
  stickyFirstColumn = false,
}: ResponsiveDataTableProps) {
  return (
    <div
      className={cn(
        "hkn-table-container w-full overflow-x-auto",
        bordered ? "border" : "border-t border-b",
        className
      )}
      style={{ borderColor: "var(--border-rule)" }}
    >
      <table
        className={cn(
          "hkn-responsive-table",
          stickyFirstColumn && "hkn-responsive-table--sticky-col",
          tableClassName
        )}
      >
        {caption && <caption className="sr-only">{caption}</caption>}
        {children}
      </table>
    </div>
  );
}
