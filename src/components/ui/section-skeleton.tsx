import * as React from "react";

/**
 * Architectural Editorial skeleton loaders with sharp 0px corners and
 * hairline rules sized to prevent Cumulative Layout Shift while streaming.
 */
export function LedgerSkeleton({
  rows = 3,
  label = "Loading entries",
}: {
  rows?: number;
  label?: string;
}) {
  return (
    <div
      aria-busy="true"
      aria-label={label}
      className="border-t border-b divide-y"
      style={{ borderColor: "var(--border-rule)" }}
    >
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col gap-2.5 py-4 sm:flex-row sm:items-center sm:justify-between"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <div className="min-w-0 flex-1 space-y-2">
            <div
              className="h-4 w-56 max-w-full animate-pulse"
              style={{ backgroundColor: "var(--border-rule)" }}
            />
            <div
              className="h-3.5 w-80 max-w-full animate-pulse"
              style={{ backgroundColor: "var(--bg-surface)" }}
            />
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div
              className="h-3.5 w-24 animate-pulse"
              style={{ backgroundColor: "var(--bg-surface)" }}
            />
            <div
              className="h-7 w-24 animate-pulse border"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CardGridSkeleton({
  cols = 3,
  cards = 3,
  label = "Loading section",
}: {
  cols?: 2 | 3 | 4;
  cards?: number;
  label?: string;
}) {
  const gridClass =
    cols === 2
      ? "sm:grid-cols-2"
      : cols === 4
        ? "sm:grid-cols-2 xl:grid-cols-4"
        : "md:grid-cols-3";

  return (
    <div
      aria-busy="true"
      aria-label={label}
      className={`grid gap-6 ${gridClass}`}
    >
      {Array.from({ length: cards }).map((_, idx) => (
        <div
          key={idx}
          className="border-t-2 pt-4 space-y-3"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <div
            className="h-3 w-24 animate-pulse"
            style={{ backgroundColor: "var(--border-rule)" }}
          />
          <div
            className="h-6 w-2/3 animate-pulse"
            style={{ backgroundColor: "var(--border-rule)" }}
          />
          <div
            className="h-14 w-full animate-pulse"
            style={{ backgroundColor: "var(--bg-surface)" }}
          />
        </div>
      ))}
    </div>
  );
}

export function ProfilePanelSkeleton({
  label = "Loading profile details",
}: {
  label?: string;
}) {
  return (
    <div
      aria-busy="true"
      aria-label={label}
      className="border p-5 space-y-4"
      style={{
        borderColor: "var(--border-rule)",
        backgroundColor: "var(--bg-surface)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="h-4 w-48 animate-pulse"
          style={{ backgroundColor: "var(--border-rule)" }}
        />
        <div
          className="h-6 w-28 animate-pulse border"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-canvas)",
          }}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-12 animate-pulse border"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
            }}
          />
        ))}
      </div>
    </div>
  );
}
