import * as React from "react";

/**
 * Top 3-color IEEE-HKN brand rule (Navy 72% / Gold 18% / Scarlet 10%).
 * Echoes IEEE-HKN Identity Guidelines p. 1 & p. 24.
 */
export function BrandAccentRule() {
  return (
    <div className="flex h-1.5 w-full" aria-hidden="true">
      <div className="w-[72%] bg-[#002855]" />
      <div className="w-[18%] bg-[#FFC72C]" />
      <div className="w-[10%] bg-[#BA0C2F]" />
    </div>
  );
}
