import * as React from "react";
import { cn } from "@/lib/utils";

interface ChapterLockupProps {
  compact?: boolean;
  onNavy?: boolean;
  className?: string;
}

/**
 * IEEE-HKN Option 6 Chapter Lock-Up (Identity Guidelines p. 7 & p. 9):
 * Horizontal IEEE-Eta Kappa Nu logo separated by a vertical rule from Beta Epsilon Chapter.
 * Replace the vector Wheatstone placeholder with official SVG assets from brand-experience.ieee.org in Phase 1.
 */
export function ChapterLockup({
  compact = false,
  onNavy = false,
  className,
}: ChapterLockupProps) {
  const logoColor = onNavy ? "#FFFFFF" : "var(--diamond-navy)";
  const innerTextColor = onNavy ? "#002855" : "var(--bg-canvas)";

  return (
    <span className={cn("inline-flex items-center gap-3 select-none", className)}>
      <svg
        width={compact ? 36 : 42}
        height={compact ? 24 : 28}
        viewBox="0 0 60 40"
        aria-hidden="true"
        className="shrink-0"
      >
        <polygon
          points="30,2 58,20 30,38 2,20"
          fill="none"
          stroke={logoColor}
          strokeWidth="3.5"
        />
        <polygon points="30,7 50,20 30,33 10,20" fill={logoColor} />
        <text
          x="30"
          y="23.5"
          textAnchor="middle"
          fontSize="11"
          fontWeight="800"
          fill={innerTextColor}
        >
          HKN
        </text>
      </svg>

      {!compact && (
        <>
          <span
            className="hidden sm:inline font-ui text-sm font-bold tracking-tight"
            style={{ color: logoColor }}
          >
            IEEE-Eta Kappa Nu
          </span>
          <span
            className="hidden sm:inline-block h-6 w-px"
            style={{ backgroundColor: onNavy ? "rgba(255,255,255,0.3)" : "var(--border-rule)" }}
            aria-hidden="true"
          />
        </>
      )}

      <span className="flex flex-col leading-tight text-left">
        <span
          className="font-ui text-xs font-bold uppercase tracking-wider"
          style={{ color: onNavy ? "#FFC72C" : "var(--brand-ieee-blue)" }}
        >
          Beta Epsilon
        </span>
        <span
          className="font-tech text-[11px] uppercase"
          style={{ color: onNavy ? "#CBD5E1" : "var(--text-muted)" }}
        >
          Ann Arbor, MI
        </span>
      </span>
    </span>
  );
}
