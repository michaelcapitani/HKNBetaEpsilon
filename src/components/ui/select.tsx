import * as React from "react";
import { cn } from "@/lib/utils";

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  /** Use on always-light surfaces (e.g. gold banners) so chevron stays Navy in dark mode. */
  forceLightChevron?: boolean;
}

/**
 * Single-element <select> styled with CSS SVG chevron (`select.select-clean`),
 * eliminating manual `<div className="relative">` + `<ChevronDown />` wrappers (P7/T1.3).
 */
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  function Select(
    { className, style, forceLightChevron = false, ...props },
    ref
  ) {
    return (
      <select
        ref={ref}
        className={cn(
          "select-clean min-h-[44px] border pl-3 text-sm",
          forceLightChevron && "select-clean-light",
          className
        )}
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-canvas)",
          color: "var(--text-primary)",
          ...style,
        }}
        {...props}
      />
    );
  }
);
