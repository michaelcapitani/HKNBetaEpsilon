import * as React from "react";
import { cn } from "@/lib/utils";

interface TripleDiamondBackdropProps {
  /** Use onNavy=true when placed on IEEE-HKN Navy (#002855) so the navy diamond reverses to white per PDF p.16 */
  onNavy?: boolean;
  className?: string;
}

/**
 * Official IEEE-HKN Triple Diamond motif (PDF p. 16):
 * Never rotated; opacity stays >= 25%; always 3 diamonds in Gold, Scarlet, and Navy (or White on Navy).
 */
export function TripleDiamondBackdrop({
  onNavy = true,
  className,
}: TripleDiamondBackdropProps) {
  const thirdStroke = onNavy ? "#FFFFFF" : "var(--diamond-navy)";

  return (
    <svg
      viewBox="0 0 360 270"
      fill="none"
      aria-hidden="true"
      className={cn("pointer-events-none select-none opacity-40", className)}
    >
      <polygon
        points="150,25 255,105 150,185 45,105"
        stroke="#BA0C2F"
        strokeWidth="2.5"
      />
      <polygon
        points="235,80 290,122 235,164 180,122"
        stroke={thirdStroke}
        strokeWidth="2.5"
      />
      <polygon
        points="260,130 330,184 260,238 190,184"
        stroke="#FFC72C"
        strokeWidth="3"
      />
    </svg>
  );
}
