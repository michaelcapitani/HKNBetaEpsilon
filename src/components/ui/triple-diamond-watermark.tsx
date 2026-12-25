import * as React from "react";
import { cn } from "@/lib/utils";

interface TripleDiamondWatermarkProps {
  /**
   * "onNavy": reverses ONLY the navy diamond to White (#FFFFFF) alongside Gold & Scarlet
   * per IEEE-Eta Kappa Nu Identity Guidelines (20-EA-337 p. 16).
   * "onLight": renders Gold, Scarlet, and Navy (#002855).
   */
  variant?: "onNavy" | "onLight";
  /**
   * Opacity strictly within 25%–50% range (defaults to 0.34, inside 30%–40% target).
   */
  opacity?: number;
  className?: string;
}

/**
 * Official IEEE-HKN Triple Diamond architectural watermark (20-EA-337 p. 16):
 * - Always unrotated (upright geometric orientation)
 * - 30%–40% opacity (never below 25%, never all-white)
 * - On dark navy backgrounds, reverses ONLY the navy diamond to White
 */
export function TripleDiamondWatermark({
  variant = "onNavy",
  opacity = 0.34,
  className,
}: TripleDiamondWatermarkProps) {
  const clampedOpacity = Math.min(0.45, Math.max(0.28, opacity));
  const thirdDiamondColor = variant === "onNavy" ? "#FFFFFF" : "#002855";

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 360 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("pointer-events-none select-none", className)}
      style={{ opacity: clampedOpacity }}
    >
      {/* Left Diamond — IEEE-HKN Gold (#FFC72C) */}
      <polygon points="70,8 132,70 70,132 8,70" fill="#FFC72C" />
      <polygon
        points="70,24 116,70 70,116 24,70"
        stroke={variant === "onNavy" ? "#002855" : "#FFFFFF"}
        strokeWidth="3"
        fill="none"
      />

      {/* Center Diamond — IEEE-HKN Scarlet (#BA0C2F) */}
      <polygon points="180,8 242,70 180,132 118,70" fill="#BA0C2F" />
      <polygon
        points="180,24 226,70 180,116 134,70"
        stroke={variant === "onNavy" ? "#002855" : "#FFFFFF"}
        strokeWidth="3"
        fill="none"
      />

      {/* Right Diamond — White on Dark Navy / Navy on Light */}
      <polygon points="290,8 352,70 290,132 228,70" fill={thirdDiamondColor} />
      <polygon
        points="290,24 336,70 290,116 244,70"
        stroke={variant === "onNavy" ? "#002855" : "#FFFFFF"}
        strokeWidth="3"
        fill="none"
      />
    </svg>
  );
}
