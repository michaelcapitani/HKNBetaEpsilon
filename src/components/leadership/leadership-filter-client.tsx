"use client";

import * as React from "react";
import { runViewTransition } from "@/lib/ui/view-transition";

export type LeadershipFilterKey =
  | "all"
  | "executive_board"
  | "committee_chairs"
  | "faculty_advisors";

export interface LeadershipGroupSection {
  key: Exclude<LeadershipFilterKey, "all">;
  label: string;
  count: number;
  node: React.ReactNode;
}

export interface LeadershipSemesterView {
  id: string;
  slug: string;
  name: string;
  isActive: boolean;
  sections: LeadershipGroupSection[];
}

export function LeadershipFilterClient({
  semesterViews,
  defaultSemesterSlug,
}: {
  semesterViews: LeadershipSemesterView[];
  defaultSemesterSlug: string;
}) {
  const [selectedSlug, setSelectedSlug] = React.useState(defaultSemesterSlug);
  const [filter, setFilter] = React.useState<LeadershipFilterKey>("all");

  // Read ?semester= client-side so /leadership remains static ISR (P3)
  React.useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get("semester");
    if (slug && semesterViews.some((s) => s.slug === slug)) {
      setSelectedSlug(slug);
    }
  }, [semesterViews]);

  const selectSemester = React.useCallback((slug: string) => {
    runViewTransition(() => {
      setSelectedSlug(slug);
      setFilter("all");
    });
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("semester", slug);
      window.history.replaceState(null, "", url.toString());
    }
  }, []);

  const activeView = React.useMemo(
    () =>
      semesterViews.find((s) => s.slug === selectedSlug) ?? semesterViews[0],
    [semesterViews, selectedSlug]
  );

  const sections = React.useMemo(
    () => activeView?.sections ?? [],
    [activeView]
  );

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
      {semesterViews.length > 1 && (
        <div
          className="border-b"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-rule)",
          }}
        >
          <div className="mx-auto flex w-full flex-wrap items-center gap-2 px-4 py-3 sm:px-6 lg:px-10 xl:px-14">
            <span
              className="mr-1 font-tech text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Term:
            </span>
            {semesterViews.map((sem) => {
              const isSelected = sem.slug === activeView?.slug;
              return (
                <button
                  key={sem.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => selectSemester(sem.slug)}
                  className="inline-flex min-h-[44px] items-center border px-3.5 font-ui text-xs font-semibold transition-colors"
                  style={{
                    borderColor: isSelected
                      ? "var(--brand-ieee-blue)"
                      : "var(--border-rule)",
                    backgroundColor: isSelected
                      ? "#002855"
                      : "var(--bg-canvas)",
                    color: isSelected ? "#FFFFFF" : "var(--text-primary)",
                  }}
                >
                  {sem.name}
                  {sem.isActive ? " · Current" : ""}
                </button>
              );
            })}
          </div>
        </div>
      )}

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
              onClick={() => runViewTransition(() => setFilter("all"))}
              className="tab-underline -mb-px inline-flex min-h-[48px] min-w-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap px-1.5 font-ui text-sm font-semibold hover:opacity-80"
              style={{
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
                  onClick={() => runViewTransition(() => setFilter(section.key))}
                  className="tab-underline -mb-px inline-flex min-h-[48px] min-w-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap px-1.5 font-ui text-sm font-semibold hover:opacity-80"
                  style={{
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

      <div key={`${activeView?.slug ?? "default"}-${filter}`} className="stream-reveal">
        {visibleSections.map((section) => (
          <React.Fragment key={section.key}>{section.node}</React.Fragment>
        ))}
      </div>
    </div>
  );
}
