"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { Mail } from "lucide-react";
import type { LeadershipEntry, LeadershipGroup } from "@/lib/cms/types";
import { cn } from "@/lib/utils";

type FilterKey = "all" | LeadershipGroup;

const CHAPTER_EMAIL = "hkn-officers@umich.edu";

const GROUPS: {
  key: LeadershipGroup;
  eyebrow: string;
  title: string;
  eyebrowColor: string;
}[] = [
  {
    key: "executive_board",
    eyebrow: "Chapter Governance",
    title: "Executive Board",
    eyebrowColor: "var(--brand-ieee-blue)",
  },
  {
    key: "committee_chairs",
    eyebrow: "Operations & Programs",
    title: "Committee Chairs",
    eyebrowColor: "var(--brand-gold-ink)",
  },
  {
    key: "faculty_advisors",
    eyebrow: "University of Michigan EECS",
    title: "Faculty Advisors",
    eyebrowColor: "var(--brand-scarlet)",
  },
];

function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "HK"
  );
}

function LeadershipCard({ entry }: { entry: LeadershipEntry }) {
  const initials = getInitials(entry.full_name);

  return (
    <article
      className="flex min-w-0 flex-col gap-3 rounded-[2px] border p-4 sm:p-5"
      style={{
        borderColor: "var(--border-rule)",
        backgroundColor: "var(--bg-canvas)",
      }}
    >
      <div className="flex items-start gap-3.5">
        {entry.photo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={entry.photo_url}
            alt={entry.full_name}
            width={48}
            height={48}
            loading="lazy"
            className="h-12 w-12 shrink-0 rounded-[2px] border object-cover"
            style={{ borderColor: "var(--border-rule)" }}
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[2px] bg-[#002855] font-tech text-xs font-bold tracking-wider text-[#FFC72C]"
          >
            {initials}
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-0.5">
          <div
            className="font-tech text-[11px] font-semibold uppercase tracking-wider"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            {entry.role_title}
          </div>
          <h3
            className="font-editorial text-lg font-semibold leading-snug break-words"
            style={{ color: "var(--text-primary)" }}
          >
            {entry.full_name}
          </h3>
        </div>

        {entry.email && (
          <a
            href={`mailto:${entry.email}`}
            aria-label={`Email ${entry.full_name}`}
            title={`Email ${entry.full_name}`}
            className="-mr-1.5 -mt-1 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[2px] border border-transparent transition-colors hover:border-[var(--border-rule)] hover:bg-[var(--bg-surface)]"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            <Mail className="h-4 w-4" aria-hidden={true} />
          </a>
        )}
      </div>

      {entry.role_description && (
        <p
          className="text-sm leading-relaxed"
          style={{ color: "var(--text-secondary)" }}
        >
          {entry.role_description}
        </p>
      )}
    </article>
  );
}

export function LeadershipRosterClient({
  entries,
}: {
  entries: LeadershipEntry[];
}) {
  const [activeGroup, setActiveGroup] = useState<FilterKey>("all");
  const tabRefs = useRef<Partial<Record<FilterKey, HTMLButtonElement | null>>>(
    {}
  );

  const entriesByGroup: Record<LeadershipGroup, LeadershipEntry[]> = {
    executive_board: entries.filter((e) => e.role_group === "executive_board"),
    committee_chairs: entries.filter(
      (e) => e.role_group === "committee_chairs"
    ),
    faculty_advisors: entries.filter(
      (e) => e.role_group === "faculty_advisors"
    ),
  };

  const tabs: { key: FilterKey; label: string; count: number }[] = [
    { key: "all", label: "All", count: entries.length },
    ...GROUPS.map((group) => ({
      key: group.key as FilterKey,
      label: group.title,
      count: entriesByGroup[group.key].length,
    })),
  ];

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    let nextIndex: number | null = null;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex === null) return;

    event.preventDefault();
    const nextTab = tabs[nextIndex];
    setActiveGroup(nextTab.key);
    tabRefs.current[nextTab.key]?.focus();
  }

  const visibleGroups =
    activeGroup === "all"
      ? GROUPS.filter((group) => entriesByGroup[group.key].length > 0)
      : GROUPS.filter((group) => group.key === activeGroup);

  return (
    <div className="space-y-8">
      <div
        className="flex flex-col gap-1 rounded-[2px] border px-4 py-2 sm:flex-row sm:items-center sm:justify-between sm:px-5"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
          <span
            className="font-ui font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            Chapter Officer Contact:
          </span>
          <a
            href={`mailto:${CHAPTER_EMAIL}`}
            className="inline-flex min-h-[44px] items-center gap-2 font-tech text-xs font-semibold underline-offset-4 hover:underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            <Mail className="h-4 w-4 shrink-0" aria-hidden={true} />
            <span>{CHAPTER_EMAIL}</span>
          </a>
        </div>
        <span
          className="font-tech text-[11px] uppercase tracking-wider"
          style={{ color: "var(--text-muted)" }}
        >
          General &amp; officer inquiries
        </span>
      </div>

      <div className="space-y-6">
        <div
          className="border-b"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <div
            role="tablist"
            aria-label="Leadership groups"
            className="flex flex-wrap gap-1 sm:gap-6"
          >
            {tabs.map((tab, index) => {
              const isSelected = activeGroup === tab.key;
              return (
                <button
                  key={tab.key}
                  ref={(el) => {
                    tabRefs.current[tab.key] = el;
                  }}
                  id={`leadership-tab-${tab.key}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls="leadership-roster-panel"
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => setActiveGroup(tab.key)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                  className={cn(
                    "inline-flex min-h-[48px] min-w-[44px] cursor-pointer items-center gap-2 border-b-2 px-2.5 py-2 font-ui text-xs font-bold uppercase tracking-wider transition-colors sm:px-0",
                    isSelected
                      ? "border-[var(--brand-gold)] text-[var(--text-primary)]"
                      : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className="font-tech text-[11px] font-semibold"
                    style={{
                      color: isSelected
                        ? "var(--brand-ieee-blue)"
                        : "var(--text-muted)",
                    }}
                  >
                    ({tab.count})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          id="leadership-roster-panel"
          role="tabpanel"
          aria-labelledby={`leadership-tab-${activeGroup}`}
          className="space-y-10"
        >
          {visibleGroups.length === 0 ? (
            <div
              className="rounded-[2px] border px-5 py-10 text-center text-sm"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-muted)",
              }}
            >
              No leadership entries are published for the current semester.
            </div>
          ) : (
            visibleGroups.map((group, idx) => {
              const items = entriesByGroup[group.key];
              return (
                <section
                  key={group.key}
                  aria-labelledby={`leadership-group-${group.key}`}
                  className={cn(
                    "space-y-5",
                    idx > 0 && "border-t pt-8"
                  )}
                  style={
                    idx > 0 ? { borderColor: "var(--border-rule)" } : undefined
                  }
                >
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div className="space-y-1">
                      <div
                        className="font-tech text-[11px] font-bold uppercase tracking-widest"
                        style={{ color: group.eyebrowColor }}
                      >
                        {group.eyebrow}
                      </div>
                      <h2
                        id={`leadership-group-${group.key}`}
                        className="font-editorial text-2xl font-normal"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {group.title}
                      </h2>
                    </div>
                    <span
                      className="font-tech text-xs uppercase tracking-wider"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {items.length} {items.length === 1 ? "Role" : "Roles"}
                    </span>
                  </div>

                  {items.length === 0 ? (
                    <div
                      className="rounded-[2px] border px-5 py-8 text-center text-sm"
                      style={{
                        borderColor: "var(--border-rule)",
                        backgroundColor: "var(--bg-surface)",
                        color: "var(--text-muted)",
                      }}
                    >
                      No {group.title.toLowerCase()} are listed for the current
                      semester.
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {items.map((entry) => (
                        <LeadershipCard key={entry.id} entry={entry} />
                      ))}
                    </div>
                  )}
                </section>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
