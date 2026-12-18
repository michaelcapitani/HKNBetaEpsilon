import * as React from "react";
import { cn } from "@/lib/utils";

interface ChapterLockupProps {
  compact?: boolean;
  onNavy?: boolean;
  className?: string;
}

/**
 * IEEE-HKN Option 6 Chapter Lock-Up (Identity Guidelines 20-EA-337 p. 7 & p. 9):
 * Official horizontal IEEE-Eta Kappa Nu logo separated by a vertical rule from Beta Epsilon Chapter.
 * Uses CSS alpha masking over the official transparent PNG marks so the logo automatically renders
 * in IEEE-HKN Navy (light mode) and reversed White (dark mode / on-navy headers & footers).
 */
export function ChapterLockup({
  compact = false,
  onNavy = false,
  className,
}: ChapterLockupProps) {
  const logoColor = onNavy ? "#FFFFFF" : "var(--diamond-navy)";

  const diamondMaskStyle: React.CSSProperties = {
    backgroundColor: logoColor,
    maskImage: "url(/brand/ieee-hkn-diamond.png)",
    WebkitMaskImage: "url(/brand/ieee-hkn-diamond.png)",
    maskSize: "contain",
    WebkitMaskSize: "contain",
    maskRepeat: "no-repeat",
    WebkitMaskRepeat: "no-repeat",
    maskPosition: "center",
    WebkitMaskPosition: "center",
  };

  const horizontalMaskStyle: React.CSSProperties = {
    backgroundColor: logoColor,
    maskImage: "url(/brand/ieee-hkn-horizontal.png)",
    WebkitMaskImage: "url(/brand/ieee-hkn-horizontal.png)",
    maskSize: "contain",
    WebkitMaskSize: "contain",
    maskRepeat: "no-repeat",
    WebkitMaskRepeat: "no-repeat",
    maskPosition: "left center",
    WebkitMaskPosition: "left center",
  };

  return (
    <span className={cn("inline-flex items-center gap-3 select-none", className)}>
      <span className="sr-only">IEEE-Eta Kappa Nu</span>

      {/* Compact / mobile official IEEE-HKN Diamond mark */}
      <span
        aria-hidden="true"
        className={cn(
          "inline-block shrink-0",
          compact ? "h-[30px] w-[36px]" : "h-[32px] w-[38px] sm:hidden"
        )}
        style={diamondMaskStyle}
      />

      {/* Desktop official horizontal IEEE-Eta Kappa Nu mark */}
      {!compact && (
        <>
          <span
            aria-hidden="true"
            className="hidden sm:inline-block shrink-0 h-[36px] w-[135px]"
            style={horizontalMaskStyle}
          />
          <span
            className="hidden sm:inline-block h-6 w-px"
            style={{
              backgroundColor: onNavy
                ? "rgba(255,255,255,0.3)"
                : "var(--border-rule)",
            }}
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
          className="font-tech text-xs uppercase"
          style={{ color: onNavy ? "#CBD5E1" : "var(--text-muted)" }}
        >
          Ann Arbor, MI
        </span>
      </span>
    </span>
  );
}
