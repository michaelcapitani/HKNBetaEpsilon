"use client";

import * as React from "react";

export type LeadershipFilterKey =
  | "all"
  | "executive_board"
  | "committee_chairs"
  | "faculty_advisors";

interface LeadershipGroupSection {
  key: Exclude<LeadershipFilterKey, "all">;
  label: string;
  count: number;
  node: React.ReactNode;
}

export function LeadershipFilterClient({
  sections,
}: {
  sections: LeadershipGroupSection[];
}) {
  const [filter, setFilter] = React.useState<LeadershipFilterKey>("all");

  const visibleSections = React.useMemo(
    () =>
      filter === "all"
        ? sections
        : sections.filter((section) => section.key === filter),
    [filter, sections]
  );

  const totalCount = React.useMemo(
    () => sections.reduce((sum, s) => sum + s.count, 0),
    [sections]
  );

  return (
    <div>
      {sections.length > 1 && (
        <div
          className="border-b"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--border-rule)",
          }}
        >
          <div
            role="tablist"
            aria-label="Filter leadership roster by group"
            className="mx-auto flex w-full flex-nowrap gap-5 overflow-x-auto px-4 sm:gap-6 sm:px-6 lg:px-10 xl:px-14"
          >
            <button
              type="button"
              role="tab"
              aria-selected={filter === "all"}
              onClick={() => setFilter("all")}
              className="-mb-px inline-flex min-h-[48px] min-w-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap border-b-2 px-1.5 font-ui text-sm font-semibold transition-colors hover:opacity-80"
              style={{
                borderColor:
                  filter === "all" ? "var(--brand-gold)" : "transparent",
                color:
                  filter === "all"
                    ? "var(--text-primary)"
                    : "var(--text-muted)",
              }}
            >
              <span>All</span>
              <span
                className="font-tech text-xs tabular-nums"
                style={{ color: "var(--text-muted)" }}
              >
                {totalCount}
              </span>
            </button>

            {sections.map((section) => {
              const active = filter === section.key;
              return (
                <button
                  key={section.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(section.key)}
                  className="-mb-px inline-flex min-h-[48px] min-w-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap border-b-2 px-1.5 font-ui text-sm font-semibold transition-colors hover:opacity-80"
                  style={{
                    borderColor: active ? "var(--brand-gold)" : "transparent",
                    color: active
                      ? "var(--text-primary)"
                      : "var(--text-muted)",
                  }}
                >
                  <span>{section.label}</span>
                  <span
                    className="font-tech text-xs tabular-nums"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {section.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div key={filter} className="stream-reveal">
        {visibleSections.map((section) => (
          <React.Fragment key={section.key}>{section.node}</React.Fragment>
        ))}
      </div>
    </div>
  );
}
