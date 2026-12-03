"use client";

import * as React from "react";
import Link from "next/link";
import { ResponsiveLedger } from "@/components/ui/hairline-section";
import { QuickFactsBar, type QuickFactItem } from "@/components/ui/quick-facts-bar";
import { StatusLabel } from "@/components/ui/status-label";
import type { RequirementCategory, RequirementTrack } from "@/lib/cms/types";

interface RequirementsTrackTabsProps {
  categories: RequirementCategory[];
  semesterName: string;
}

const TRACK_TABS: Array<{ key: RequirementTrack; label: string }> = [
  { key: "electee", label: "Electee Track" },
  { key: "active_member", label: "Active Member Track" },
];

function formatTarget(value: number): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0";
  return Number.isInteger(num) ? String(num) : num.toFixed(1).replace(/\.0$/, "");
}

function formatUnit(value: number, unit: RequirementCategory["unit"]): string {
  const n = Number(value);
  if (unit === "hours") return n === 1 ? "hr" : "hrs";
  if (unit === "events") return n === 1 ? "event" : "events";
  return n === 1 ? "pt" : "pts";
}

export function RequirementsTrackTabs({
  categories,
  semesterName,
}: RequirementsTrackTabsProps) {
  const [activeTrack, setActiveTrack] = React.useState<RequirementTrack>("electee");
  const tabRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  const electeeCount = React.useMemo(
    () => categories.filter((c) => c.track === "electee").length,
    [categories]
  );
  const activeCount = React.useMemo(
    () => categories.filter((c) => c.track === "active_member").length,
    [categories]
  );

  const trackCategories = React.useMemo(
    () =>
      categories
        .filter((c) => c.track === activeTrack)
        .sort((a, b) => a.sort_order - b.sort_order),
    [categories, activeTrack]
  );

  const summary = React.useMemo(() => {
    let totalHours = 0;
    let totalEvents = 0;
    let totalPoints = 0;
    let hoursCategories = 0;
    let eventsCategories = 0;
    let pointsCategories = 0;

    for (const cat of trackCategories) {
      const val = Number(cat.target_value) || 0;
      if (cat.unit === "hours") {
        totalHours += val;
        hoursCategories += 1;
      } else if (cat.unit === "events") {
        totalEvents += val;
        eventsCategories += 1;
      } else if (cat.unit === "points") {
        totalPoints += val;
        pointsCategories += 1;
      }
    }

    return {
      totalHours,
      totalEvents,
      totalPoints,
      hoursCategories,
      eventsCategories,
      pointsCategories,
      categoryCount: trackCategories.length,
    };
  }, [trackCategories]);

  const factItems = React.useMemo<QuickFactItem[]>(() => {
    const items: QuickFactItem[] = [
      {
        label: "Service & Tutoring",
        value: `${formatTarget(summary.totalHours)} hrs`,
        hint: `${summary.hoursCategories} hour ${
          summary.hoursCategories === 1 ? "category" : "categories"
        }`,
      },
      {
        label: "Required Events",
        value: `${formatTarget(summary.totalEvents)} events`,
        hint: `${summary.eventsCategories} event ${
          summary.eventsCategories === 1 ? "category" : "categories"
        }`,
      },
    ];

    if (summary.totalPoints > 0) {
      items.push({
        label: "Additional Points",
        value: `${formatTarget(summary.totalPoints)} pts`,
        hint: `${summary.pointsCategories} point ${
          summary.pointsCategories === 1 ? "category" : "categories"
        }`,
      });
    }

    items.push({
      label: "Tracked Categories",
      value: `${summary.categoryCount} categories`,
      hint: `${semesterName} targets`,
    });

    return items;
  }, [summary, semesterName]);

  const commitmentSummaryText = React.useMemo(() => {
    const parts = [
      `${formatTarget(summary.totalHours)} hrs`,
      `${formatTarget(summary.totalEvents)} events`,
    ];
    if (summary.totalPoints > 0) {
      parts.push(`${formatTarget(summary.totalPoints)} pts`);
    }
    return parts.join(" · ");
  }, [summary]);

  function handleTabKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % TRACK_TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + TRACK_TABS.length) % TRACK_TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TRACK_TABS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTrack(TRACK_TABS[nextIndex].key);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  const isElectee = activeTrack === "electee";
  const detailHref = isElectee
    ? "/requirements/electing"
    : "/requirements/active-member";

  return (
    <div className="space-y-6">
      {/* Hairline Tab Strip */}
      <div
        className="flex flex-col gap-3 border-b sm:flex-row sm:items-end sm:justify-between"
        style={{ borderColor: "var(--border-rule)" }}
      >
        <div
          role="tablist"
          aria-label="Membership requirement tracks"
          className="flex flex-wrap gap-4 sm:gap-8"
        >
          {TRACK_TABS.map((item, idx) => {
            const isSelected = activeTrack === item.key;
            const count = item.key === "electee" ? electeeCount : activeCount;
            return (
              <button
                key={item.key}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                id={`track-tab-${item.key}`}
                aria-selected={isSelected}
                aria-controls={`track-panel-${item.key}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActiveTrack(item.key)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className="-mb-px inline-flex min-h-[48px] items-center gap-2 border-b-2 px-1 font-ui text-xs font-bold uppercase tracking-wider transition-colors hover:opacity-85 sm:px-0 sm:text-sm"
                style={{
                  borderColor: isSelected ? "var(--brand-gold)" : "transparent",
                  color: isSelected
                    ? "var(--text-primary)"
                    : "var(--text-muted)",
                }}
              >
                <span>{item.label}</span>
                <span
                  className="rounded-[2px] border px-1.5 py-0.5 font-tech text-[11px] font-semibold tabular-nums"
                  style={{
                    borderColor: "var(--border-rule)",
                    backgroundColor: "var(--bg-surface)",
                    color: isSelected
                      ? "var(--brand-gold-ink)"
                      : "var(--text-muted)",
                  }}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div
          className="pb-2.5 font-tech text-xs font-semibold uppercase tracking-wider"
          style={{ color: "var(--brand-gold-ink)" }}
        >
          {commitmentSummaryText}
        </div>
      </div>

      {/* Active Track Panel */}
      <div
        role="tabpanel"
        id={`track-panel-${activeTrack}`}
        aria-labelledby={`track-tab-${activeTrack}`}
        className="space-y-6"
      >
        <QuickFactsBar
          columns={factItems.length === 3 ? 3 : 4}
          items={factItems}
        />

        <ResponsiveLedger
          emptyText={`No ${isElectee ? "electee" : "active member"} categories configured for ${semesterName}.`}
          rows={trackCategories.map((cat) => ({
            id: cat.id,
            primary: cat.name,
            secondary: cat.description,
            meta: (
              <span
                className="inline-flex items-center rounded-[2px] border px-2 py-0.5 font-tech text-xs font-semibold tabular-nums"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-primary)",
                }}
              >
                {formatTarget(cat.target_value)}{" "}
                {formatUnit(cat.target_value, cat.unit)}
              </span>
            ),
            status: (
              <StatusLabel
                tone={isElectee ? "pending" : "approved"}
                label={isElectee ? "Electee" : "Active"}
              />
            ),
            accentTone: isElectee ? "gold" : "blue",
          }))}
        />

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <p className="text-xs sm:text-sm" style={{ color: "var(--text-muted)" }}>
            {isElectee
              ? "Electees complete all requirements within one semester prior to initiation."
              : "Active members maintain standing each semester to vote and hold chapter office."}
          </p>
          <Link
            href={detailHref}
            className="inline-flex min-h-[44px] items-center rounded-[2px] bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90"
            style={{ borderBottom: "3px solid #FFC72C" }}
          >
            {isElectee
              ? "Open Electing Requirements →"
              : "Open Active Member Guide →"}
          </Link>
        </div>
      </div>
    </div>
  );
}
