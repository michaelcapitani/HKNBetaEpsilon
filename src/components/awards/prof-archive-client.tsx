"use client";

import * as React from "react";
import { Award, ExternalLink, Search, X } from "lucide-react";
import { ResponsiveDataTable } from "@/components/ui/responsive-data-table";
import { DisclosureRow } from "@/components/ui/disclosure-row";
import { EmptyState } from "@/components/ui/empty-state";

export interface ProfAwardEntryClient {
  id: string;
  academic_year: string;
  professor_name: string;
  department: string | null;
  citation: string | null;
  story_url: string | null;
  sort_order: number;
}

export interface ProfAwardYearClient {
  year: string;
  ece?: ProfAwardEntryClient;
  cse?: ProfAwardEntryClient;
  others: ProfAwardEntryClient[];
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function ProfNameCell({
  entry,
  winCount,
  prefix,
}: {
  entry?: ProfAwardEntryClient;
  winCount?: number;
  prefix?: string;
}) {
  if (!entry) {
    return (
      <span className="text-xs" style={{ color: "var(--text-muted)" }}>
        —
      </span>
    );
  }

  const label = prefix
    ? `${prefix}: ${entry.professor_name}`
    : entry.professor_name;
  const isRepeat = (winCount ?? 1) > 1;

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        {entry.story_url ? (
          <a
            href={entry.story_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] items-center gap-1.5 font-ui text-sm font-semibold hover:underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            <span>{label}</span>
            <ExternalLink
              className="h-3.5 w-3.5 shrink-0 opacity-70"
              aria-hidden="true"
            />
          </a>
        ) : (
          <span className="inline-flex min-h-[44px] items-center font-ui text-sm font-semibold">
            {label}
          </span>
        )}
        {isRepeat && (
          <span
            className="border px-1.5 py-0.5 font-tech text-xs font-bold uppercase tracking-wider tabular-nums"
            style={{
              borderColor: "var(--brand-gold)",
              color: "var(--brand-gold-ink)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            {winCount}× Honoree
          </span>
        )}
      </div>
      {entry.citation && (
        <p
          className="text-xs leading-relaxed"
          style={{ color: "var(--text-secondary)" }}
        >
          {entry.citation}
        </p>
      )}
    </div>
  );
}

function ProfYearRows({
  rows,
  winCounts,
  compactPadding = false,
}: {
  rows: ProfAwardYearClient[];
  winCounts: Map<string, number>;
  compactPadding?: boolean;
}) {
  const cellPad = compactPadding ? "py-2.5 px-4" : "px-4 py-3";
  const yearPad = compactPadding ? "py-2.5 pr-4" : "px-4 py-3";
  const lastPad = compactPadding ? "py-2.5 pl-4" : "px-4 py-3";

  return (
    <tbody>
      {rows.map((row) => (
        <tr key={row.year}>
          <td
            data-primary="true"
            data-label="Year"
            className={`${yearPad} font-tech font-bold tabular-nums align-top`}
          >
            {row.year}
          </td>
          <td
            data-label="ECE Professor of the Year"
            className={`${cellPad} align-top`}
          >
            <ProfNameCell
              entry={row.ece}
              winCount={
                row.ece
                  ? winCounts.get(normalizeName(row.ece.professor_name))
                  : undefined
              }
            />
          </td>
          <td
            data-label="CSE Professor of the Year"
            className={`${lastPad} align-top`}
          >
            <ProfNameCell
              entry={row.cse}
              winCount={
                row.cse
                  ? winCounts.get(normalizeName(row.cse.professor_name))
                  : undefined
              }
            />
            {row.others.map((other) => (
              <div key={other.id} className="mt-1">
                <ProfNameCell
                  entry={other}
                  prefix={other.department || undefined}
                  winCount={winCounts.get(normalizeName(other.professor_name))}
                />
              </div>
            ))}
          </td>
        </tr>
      ))}
    </tbody>
  );
}

export function ProfArchiveClient({
  years,
}: {
  years: ProfAwardYearClient[];
}) {
  const [query, setQuery] = React.useState("");
  const deferredQuery = React.useDeferredValue(query);
  const isSearching = deferredQuery.trim().length > 0;

  const winCounts = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of years) {
      const items = [row.ece, row.cse, ...row.others].filter(
        (x): x is ProfAwardEntryClient => Boolean(x)
      );
      for (const item of items) {
        const key = normalizeName(item.professor_name);
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    return counts;
  }, [years]);

  const latestYear = years[0] ?? null;
  const recentYears = React.useMemo(() => years.slice(0, 3), [years]);
  const earlierYears = React.useMemo(() => years.slice(3), [years]);
  const earliestYear =
    earlierYears.length > 0
      ? earlierYears[earlierYears.length - 1]?.year
      : undefined;
  const latestEarlierYear =
    earlierYears.length > 0 ? earlierYears[0]?.year : undefined;

  const filteredYears = React.useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase();
    if (!needle) return years;
    const out: ProfAwardYearClient[] = [];
    for (const row of years) {
      const yearMatch = row.year.toLowerCase().includes(needle);
      const matchEntry = (entry?: ProfAwardEntryClient) => {
        if (!entry) return false;
        if (yearMatch) return true;
        return (
          entry.professor_name.toLowerCase().includes(needle) ||
          (entry.department ?? "").toLowerCase().includes(needle) ||
          (entry.citation ?? "").toLowerCase().includes(needle)
        );
      };

      const ece = matchEntry(row.ece) ? row.ece : undefined;
      const cse = matchEntry(row.cse) ? row.cse : undefined;
      const others = row.others.filter((other) => matchEntry(other));

      if (ece || cse || others.length > 0) {
        out.push({ year: row.year, ece, cse, others });
      }
    }
    return out;
  }, [years, deferredQuery]);

  const totalHonoreesShown = React.useMemo(
    () =>
      filteredYears.reduce(
        (acc, r) => acc + (r.ece ? 1 : 0) + (r.cse ? 1 : 0) + r.others.length,
        0
      ),
    [filteredYears]
  );

  const totalHonoreesAll = React.useMemo(
    () =>
      years.reduce(
        (acc, r) => acc + (r.ece ? 1 : 0) + (r.cse ? 1 : 0) + r.others.length,
        0
      ),
    [years]
  );

  return (
    <div className="space-y-8">
      {/* Current-Year Teaching Excellence Spotlight (T2.3) */}
      {latestYear && (latestYear.ece || latestYear.cse) && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="font-tech text-xs font-bold uppercase tracking-widest tabular-nums"
              style={{ color: "var(--brand-gold-ink)" }}
            >
              {latestYear.year} Honorees · Hall of Teaching Excellence
            </span>
            <span
              className="font-tech text-xs uppercase tracking-wider tabular-nums"
              style={{ color: "var(--text-muted)" }}
            >
              {years.length} Years Archived
            </span>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            {latestYear.ece && (
              <article
                className="border border-t-2 p-5 space-y-3"
                style={{
                  borderColor: "var(--border-rule)",
                  borderTopColor: "var(--brand-ieee-blue)",
                  backgroundColor: "var(--bg-surface)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-tech text-xs font-bold uppercase tracking-wider"
                    style={{ color: "var(--brand-ieee-blue)" }}
                  >
                    ECE · {latestYear.year}
                  </span>
                  {(winCounts.get(normalizeName(latestYear.ece.professor_name)) ??
                    1) > 1 ? (
                    <span
                      className="border px-2 py-0.5 font-tech text-xs font-bold uppercase tracking-wider tabular-nums"
                      style={{
                        borderColor: "var(--brand-gold)",
                        color: "var(--brand-gold-ink)",
                        backgroundColor: "var(--bg-canvas)",
                      }}
                    >
                      {winCounts.get(normalizeName(latestYear.ece.professor_name))}
                      × Honoree
                    </span>
                  ) : (
                    <Award
                      className="h-4 w-4"
                      style={{ color: "var(--brand-ieee-blue)" }}
                      aria-hidden="true"
                    />
                  )}
                </div>
                <h3 className="font-editorial text-2xl font-normal">
                  {latestYear.ece.professor_name}
                </h3>
                {latestYear.ece.citation && (
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {latestYear.ece.citation}
                  </p>
                )}
                {latestYear.ece.story_url && (
                  <a
                    href={latestYear.ece.story_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 font-ui text-xs font-bold uppercase tracking-wider hover:underline"
                    style={{ color: "var(--brand-ieee-blue)" }}
                  >
                    <span>Read U-M ECE Feature</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </article>
            )}

            {latestYear.cse && (
              <article
                className="border border-t-2 p-5 space-y-3"
                style={{
                  borderColor: "var(--border-rule)",
                  borderTopColor: "var(--brand-gold)",
                  backgroundColor: "var(--bg-surface)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-tech text-xs font-bold uppercase tracking-wider"
                    style={{ color: "var(--brand-gold-ink)" }}
                  >
                    CSE · {latestYear.year}
                  </span>
                  {(winCounts.get(normalizeName(latestYear.cse.professor_name)) ??
                    1) > 1 ? (
                    <span
                      className="border px-2 py-0.5 font-tech text-xs font-bold uppercase tracking-wider tabular-nums"
                      style={{
                        borderColor: "var(--brand-gold)",
                        color: "var(--brand-gold-ink)",
                        backgroundColor: "var(--bg-canvas)",
                      }}
                    >
                      {winCounts.get(normalizeName(latestYear.cse.professor_name))}
                      × Honoree
                    </span>
                  ) : (
                    <Award
                      className="h-4 w-4"
                      style={{ color: "var(--brand-gold-ink)" }}
                      aria-hidden="true"
                    />
                  )}
                </div>
                <h3 className="font-editorial text-2xl font-normal">
                  {latestYear.cse.professor_name}
                </h3>
                {latestYear.cse.citation && (
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {latestYear.cse.citation}
                  </p>
                )}
                {latestYear.cse.story_url && (
                  <a
                    href={latestYear.cse.story_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 font-ui text-xs font-bold uppercase tracking-wider hover:underline"
                    style={{ color: "var(--brand-ieee-blue)" }}
                  >
                    <span>Read U-M CSE Feature</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </article>
            )}
          </div>
        </div>
      )}

      {/* Searchable Honor Roll Archive (Recent 3 Years Shown; Earlier Years Collapsed by Default) */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="status"
            aria-live="polite"
            className="font-tech text-xs uppercase tracking-wider tabular-nums"
            style={{ color: "var(--text-muted)" }}
          >
            {isSearching
              ? `Showing ${totalHonoreesShown} of ${totalHonoreesAll} honorees across ${filteredYears.length} ${filteredYears.length === 1 ? "year" : "years"}`
              : `Recent Recipients · ${totalHonoreesAll} honorees across ${years.length} years`}
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search professor or year..."
              aria-label="Search Professor of the Year archive"
              className="min-h-[44px] w-full border py-2 pl-9 pr-10 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-rule)",
                color: "var(--text-primary)",
              }}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-0 top-0 inline-flex h-[44px] w-[44px] items-center justify-center"
                style={{ color: "var(--text-muted)" }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {isSearching ? (
          filteredYears.length === 0 ? (
            <EmptyState
              title="No matching honorees found"
              description="Try searching by last name (e.g., Fessler, DeOrio, Juett) or award year."
              action={
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
                >
                  Clear Search
                </button>
              }
            />
          ) : (
            <ResponsiveDataTable caption="Matching IEEE-HKN Professor of the Year recipients (ECE & CSE)">
              <thead className="font-tech text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 w-24">Year</th>
                  <th className="px-4 py-3">ECE Professor of the Year</th>
                  <th className="px-4 py-3">CSE Professor of the Year</th>
                </tr>
              </thead>
              <ProfYearRows rows={filteredYears} winCounts={winCounts} />
            </ResponsiveDataTable>
          )
        ) : (
          <div className="space-y-5">
            <ResponsiveDataTable caption="Recent IEEE-HKN Professor of the Year recipients (ECE & CSE)">
              <thead className="font-tech text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 w-24">Year</th>
                  <th className="px-4 py-3">ECE Professor of the Year</th>
                  <th className="px-4 py-3">CSE Professor of the Year</th>
                </tr>
              </thead>
              <ProfYearRows rows={recentYears} winCounts={winCounts} />
            </ResponsiveDataTable>

            {earlierYears.length > 0 && (
              <DisclosureRow
                label={
                  earliestYear && latestEarlierYear
                    ? `View Earlier Recipients (${earliestYear}–${latestEarlierYear})`
                    : "View Earlier Recipients"
                }
                badge={`${earlierYears.length} years`}
              >
                <ResponsiveDataTable
                  bordered={false}
                  caption="Earlier IEEE-HKN Professor of the Year recipients (ECE & CSE)"
                >
                  <thead className="font-tech text-xs uppercase tracking-wider">
                    <tr>
                      <th className="py-2 pr-4 w-24">Year</th>
                      <th className="py-2 px-4">ECE Professor of the Year</th>
                      <th className="py-2 pl-4">CSE Professor of the Year</th>
                    </tr>
                  </thead>
                  <ProfYearRows
                    rows={earlierYears}
                    winCounts={winCounts}
                    compactPadding
                  />
                </ResponsiveDataTable>
              </DisclosureRow>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
