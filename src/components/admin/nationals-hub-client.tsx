"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileText,
  Users,
  XCircle,
} from "lucide-react";
import { EVENT_TYPE_LABELS, type EventType } from "@/lib/events/types";
import {
  NATIONALS_LINKS,
  NATIONALS_MILESTONES,
  type NationalsHubData,
  type NationalsEventReportRow,
  type NationalsMilestoneKey,
} from "@/lib/nationals/types";
import {
  markEventNationalsReportedAction,
  toggleNationalsMilestoneAction,
} from "@/app/admin/nationals/actions";

type HubTab = "activities" | "annual" | "induction" | "officers";

function formatShortDate(iso: string | null): string {
  if (!iso) return "TBD";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function downloadCsv(filename: string, headers: string[], rows: string[][]) {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const csv = [headers, ...rows].map((r) => r.map(esc).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function buildEventReportText(
  evt: NationalsEventReportRow,
  semesterName: string
): string {
  return [
    `Chapter: IEEE-HKN Beta Epsilon (University of Michigan)`,
    `Term: ${semesterName}`,
    `Activity Title: ${evt.title}`,
    `Category: ${EVENT_TYPE_LABELS[evt.event_type] ?? evt.event_type}`,
    `Date: ${formatShortDate(evt.start_time)}`,
    `Location: ${evt.location || "EECS Building, Ann Arbor, MI"}`,
    `IEEE-HKN Members Attended: ${evt.hkn_member_count}`,
    `Electees Attended: ${evt.electee_count}`,
    `Non-Members / Guests Attended: ${evt.guest_count}`,
    `Total Attendees: ${evt.total_attendees}`,
    `Total Volunteer / Activity Hours: ${evt.total_volunteer_hours}`,
    `Description: ${evt.description || "Chapter activity hosted by IEEE-HKN Beta Epsilon."}`,
  ].join("\n");
}

export function NationalsHubClient({ data }: { data: NationalsHubData }) {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<HubTab>("activities");
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [banner, setBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const reportedCount = data.events.filter(
    (e) => Boolean(e.nationals_reported_at)
  ).length;
  const overdueCount = data.events.filter(
    (e) =>
      !e.nationals_reported_at &&
      e.days_since_event !== null &&
      e.days_since_event >= 14
  ).length;
  const totalVolunteerHours =
    Math.round(
      data.events.reduce((acc, e) => acc + e.total_volunteer_hours, 0) * 10
    ) / 10;

  // Group events by type for Annual Report Rollup
  const rollupByType = React.useMemo(() => {
    const map = new Map<
      EventType,
      { count: number; attendees: number; hours: number; reported: number }
    >();
    for (const e of data.events) {
      const cur = map.get(e.event_type) ?? {
        count: 0,
        attendees: 0,
        hours: 0,
        reported: 0,
      };
      cur.count += 1;
      cur.attendees += e.total_attendees;
      cur.hours = Math.round((cur.hours + e.total_volunteer_hours) * 10) / 10;
      if (e.nationals_reported_at) cur.reported += 1;
      map.set(e.event_type, cur);
    }
    return Array.from(map.entries());
  }, [data.events]);

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2500);
    } catch {
      setBanner({
        ok: false,
        message: "Clipboard access blocked by browser.",
      });
    }
  }

  function handleToggleReported(evt: NationalsEventReportRow) {
    startTransition(async () => {
      const res = await markEventNationalsReportedAction(
        evt.id,
        !evt.nationals_reported_at,
        evt.nationals_report_notes
      );
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  function handleToggleMilestone(key: NationalsMilestoneKey) {
    const current = data.compliance[key];
    startTransition(async () => {
      const res = await toggleNationalsMilestoneAction(
        data.selectedSemesterId,
        key,
        !current?.completed_at,
        current?.notes ?? ""
      );
      setBanner(res);
      if (res.ok) router.refresh();
    });
  }

  function exportAnnualCsv() {
    downloadCsv(
      `hkn-beta-epsilon-annual-report-${data.selectedSemesterName.toLowerCase().replace(/\s+/g, "-")}.csv`,
      [
        "Title",
        "Category",
        "Date",
        "Location",
        "IEEE-HKN Members",
        "Electees",
        "Guests",
        "Total Attendees",
        "Total Hours",
        "Reported to Nationals",
      ],
      data.events.map((e) => [
        e.title,
        EVENT_TYPE_LABELS[e.event_type] ?? e.event_type,
        formatShortDate(e.start_time),
        e.location,
        String(e.hkn_member_count),
        String(e.electee_count),
        String(e.guest_count),
        String(e.total_attendees),
        String(e.total_volunteer_hours),
        e.nationals_reported_at ? formatShortDate(e.nationals_reported_at) : "No",
      ])
    );
  }

  function buildAnnualMarkdown(): string {
    const lines = [
      `# IEEE-HKN Beta Epsilon — Chapter Activity Summary (${data.selectedSemesterName})`,
      ``,
      `- **Total Events:** ${data.events.length}`,
      `- **Reported to Nationals:** ${reportedCount} / ${data.events.length}`,
      `- **Total Volunteer / Activity Hours:** ${totalVolunteerHours}`,
      `- **Current Electee Class Size:** ${data.electees.length}`,
      ``,
      `## Breakdown by Activity Category`,
      ...rollupByType.map(
        ([type, stats]) =>
          `- **${EVENT_TYPE_LABELS[type] ?? type}**: ${stats.count} event(s), ${stats.attendees} total attendees, ${stats.hours} hrs`
      ),
    ];
    return lines.join("\n");
  }

  function exportInductionCsv() {
    downloadCsv(
      `hkn-beta-epsilon-induction-roster-${data.selectedSemesterName.toLowerCase().replace(/\s+/g, "-")}.csv`,
      [
        "Full Name",
        "Email",
        "Uniqname",
        "Academic Level",
        "Major",
        "Expected Graduation",
        "Initiation Term",
        "IEEE Member Number",
      ],
      data.electees.map((e) => [
        e.full_name,
        e.email,
        e.uniqname ?? "",
        e.electee_level ?? "",
        e.major ?? "",
        e.grad_term ?? "",
        e.initiation_term ?? data.selectedSemesterName,
        e.ieee_member_number ?? "",
      ])
    );
  }

  function exportOfficersCsv() {
    downloadCsv(
      `hkn-beta-epsilon-vtools-officers.csv`,
      ["Full Name", "Position Title", "Group", "Email"],
      data.officers.map((o) => [
        o.full_name,
        o.role_title,
        o.role_group,
        o.email,
      ])
    );
  }

  return (
    <div className="space-y-8">
      {/* Quick-Launch Nationals Portals */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Chapter Operations Hub",
            detail: "Activity Reports, Inductions & Annual Report",
            href: NATIONALS_LINKS.chapterOps,
            accent: "#FFC72C",
          },
          {
            label: "Beta Epsilon National Page",
            detail: "Official chapter listing on hkn.ieee.org",
            href: NATIONALS_LINKS.betaEpsilon,
            accent: "#00629B",
          },
          {
            label: "IEEE vTools Portal",
            detail: "Officer Reporting & IEEE chapter roster",
            href: NATIONALS_LINKS.vtools,
            accent: "#002855",
          },
          {
            label: "IEEE-HKN Nationals Home",
            detail: "National awards, governance & resources",
            href: NATIONALS_LINKS.home,
            accent: "#44C8F5",
          },
        ].map((link) => (
          <a
            key={link.href}
            href={link.href}
            target="_blank"
            rel="noreferrer"
            className="flex flex-col justify-between gap-2 border p-4 transition-colors hover:bg-[var(--bg-surface)]"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-canvas)",
              borderTop: `3px solid ${link.accent}`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-ui text-sm font-bold">{link.label}</span>
              <ExternalLink
                className="h-4 w-4 shrink-0"
                style={{ color: "var(--brand-ieee-blue)" }}
                aria-hidden="true"
              />
            </div>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              {link.detail}
            </p>
          </a>
        ))}
      </div>

      {/* Semester Selector + Compliance Checklist */}
      <section
        className="border p-5 space-y-4"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div
              className="font-tech text-xs font-bold uppercase tracking-widest"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              Nationals Standing &amp; Compliance
            </div>
            <h2 className="font-editorial text-2xl">
              Required Reporting Checklist ({data.selectedSemesterName})
            </h2>
          </div>

          {data.semesters.length > 0 && (
            <div className="relative">
              <select
                aria-label="Select semester"
                value={data.selectedSemesterId}
                onChange={(e) =>
                  router.push(`/admin/nationals?semester=${e.target.value}`)
                }
                className="min-h-[44px] appearance-none border pl-3 pr-10 font-tech text-xs font-bold uppercase"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-rule)",
                  color: "var(--text-primary)",
                }}
              >
                {data.semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.is_active ? "(Active)" : ""}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              />
            </div>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {NATIONALS_MILESTONES.map((m) => {
            const state = data.compliance[m.key];
            const done = Boolean(state?.completed_at);
            return (
              <div
                key={m.key}
                className="flex flex-col justify-between gap-3 border p-4"
                style={{
                  borderColor: done
                    ? "var(--status-approved)"
                    : "var(--border-rule)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              >
                <div className="space-y-1.5">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={done}
                      disabled={isPending || !data.selectedSemesterId}
                      onChange={() => handleToggleMilestone(m.key)}
                      className="mt-0.5 h-4 w-4 shrink-0"
                    />
                    <span className="font-ui text-sm font-bold leading-snug">
                      {m.title}
                    </span>
                  </label>
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {m.description}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t text-xs font-tech tabular-nums" style={{ borderColor: "var(--border-rule)" }}>
                  <span
                    style={{
                      color: done
                        ? "var(--status-approved)"
                        : "var(--text-muted)",
                    }}
                  >
                    {done
                      ? `Done ${formatShortDate(state.completed_at)}`
                      : "Pending"}
                  </span>
                  <a
                    href={m.portalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1 uppercase font-bold hover:underline"
                    style={{ color: "var(--brand-ieee-blue)" }}
                  >
                    <span>{m.portalLabel}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {banner && (
        <div
          role="status"
          className="flex items-center justify-between gap-4 border-l-4 px-4 py-3 text-sm"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: banner.ok
              ? "var(--status-approved)"
              : "var(--brand-scarlet)",
          }}
        >
          <div className="flex items-center gap-2">
            {banner.ok ? (
              <CheckCircle2
                className="h-4 w-4 shrink-0"
                style={{ color: "var(--status-approved)" }}
                aria-hidden="true"
              />
            ) : (
              <XCircle
                className="h-4 w-4 shrink-0"
                style={{ color: "var(--brand-scarlet)" }}
                aria-hidden="true"
              />
            )}
            <span>{banner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="min-h-[44px] px-3 font-tech text-xs font-bold uppercase underline"
            style={{ color: "var(--text-muted)" }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Operations Tabs */}
      <div
        role="tablist"
        aria-label="Nationals reporting tools"
        className="flex flex-wrap gap-2 border-b pb-2"
        style={{ borderColor: "var(--border-rule)" }}
      >
        {(
          [
            {
              key: "activities",
              label: `Activity Reports (${reportedCount}/${data.events.length})`,
              Icon: ClipboardCheck,
            },
            {
              key: "annual",
              label: "Annual Report Rollup",
              Icon: FileText,
            },
            {
              key: "induction",
              label: `Induction Roster (${data.electees.length})`,
              Icon: Users,
            },
            {
              key: "officers",
              label: `vTools Officers (${data.officers.length})`,
              Icon: Users,
            },
          ] as const
        ).map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            onClick={() => setActiveTab(key)}
            className="inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 font-ui text-xs font-bold uppercase tracking-wider"
            style={{
              borderColor:
                activeTab === key ? "var(--brand-gold)" : "transparent",
              color:
                activeTab === key ? "var(--text-primary)" : "var(--text-muted)",
            }}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: CHAPTER ACTIVITY REPORTS & 14-DAY TRACKER */}
      {activeTab === "activities" && (
        <div className="space-y-4">
          {overdueCount > 0 && (
            <div
              className="flex items-center gap-2.5 border-l-4 px-4 py-3 text-sm"
              style={{
                borderColor: "var(--status-pending)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <AlertTriangle
                className="h-4 w-4 shrink-0"
                style={{ color: "var(--status-pending)" }}
                aria-hidden="true"
              />
              <span>
                <strong>{overdueCount}</strong> completed event
                {overdueCount === 1 ? " is" : "s are"} past IEEE-HKN&apos;s
                recommended <strong>14-day reporting window</strong>. Copy the
                auto-compiled summary below and submit via Chapter Operations.
              </span>
            </div>
          )}

          {data.events.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              No events recorded for {data.selectedSemesterName} yet.
            </p>
          ) : (
            <>
              <div
                role="region"
                tabIndex={0}
                aria-label="Chapter activity reports"
                className="hidden overflow-x-auto border md:block"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <table className="w-full text-left text-xs">
                  <thead
                    className="border-b font-tech text-xs uppercase tracking-wider"
                    style={{
                      borderColor: "var(--border-rule)",
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--text-muted)",
                    }}
                  >
                    <tr>
                      <th className="px-4 py-3">Event</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Attendance</th>
                      <th className="px-4 py-3">Hours</th>
                      <th className="px-4 py-3">Nationals Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-rule)]">
                    {data.events.map((evt) => {
                      const isOverdue =
                        !evt.nationals_reported_at &&
                        evt.days_since_event !== null &&
                        evt.days_since_event >= 14;
                      return (
                        <tr key={evt.id}>
                          <td className="px-4 py-3">
                            <div className="font-ui text-sm font-bold">
                              {evt.title}
                            </div>
                            <div
                              className="font-tech text-xs uppercase"
                              style={{ color: "var(--brand-ieee-blue)" }}
                            >
                              {EVENT_TYPE_LABELS[evt.event_type] ?? evt.event_type}
                              {evt.location ? ` · ${evt.location}` : ""}
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap font-tech tabular-nums">
                            {formatShortDate(evt.start_time)}
                          </td>
                          <td className="px-4 py-3 font-tech tabular-nums">
                            <div>{evt.total_attendees} total</div>
                            <div
                              className="text-xs"
                              style={{ color: "var(--text-muted)" }}
                            >
                              {evt.hkn_member_count} IEEE-HKN · {evt.electee_count}{" "}
                              Electees · {evt.guest_count} Guests
                            </div>
                          </td>
                          <td className="px-4 py-3 font-tech font-bold tabular-nums">
                            {evt.total_volunteer_hours}h
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap font-tech tabular-nums">
                            {evt.nationals_reported_at ? (
                              <span
                                className="inline-flex items-center gap-1"
                                style={{ color: "var(--status-approved)" }}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Reported {formatShortDate(evt.nationals_reported_at)}
                              </span>
                            ) : isOverdue ? (
                              <span
                                className="inline-flex items-center gap-1 font-bold"
                                style={{ color: "var(--brand-scarlet)" }}
                              >
                                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                                Overdue ({evt.days_since_event}d ago)
                              </span>
                            ) : (
                              <span style={{ color: "var(--text-muted)" }}>
                                Not Reported
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(
                                    evt.id,
                                    buildEventReportText(
                                      evt,
                                      data.selectedSemesterName
                                    )
                                  )
                                }
                                className="inline-flex min-h-[44px] items-center gap-1 border px-3 font-tech text-xs font-bold uppercase hover:bg-[var(--bg-surface)]"
                                style={{ borderColor: "var(--border-rule)" }}
                              >
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>
                                  {copiedId === evt.id ? "Copied!" : "Copy Report"}
                                </span>
                              </button>

                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleToggleReported(evt)}
                                className="min-h-[44px] border px-3 font-tech text-xs font-bold uppercase"
                                style={{
                                  borderColor: evt.nationals_reported_at
                                    ? "var(--border-rule)"
                                    : "var(--status-approved)",
                                  color: evt.nationals_reported_at
                                    ? "var(--text-muted)"
                                    : "var(--status-approved)",
                                }}
                              >
                                {evt.nationals_reported_at
                                  ? "Unmark"
                                  : "Mark Reported"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div
                className="divide-y divide-[var(--border-rule)] border md:hidden"
                style={{ borderColor: "var(--border-rule)" }}
              >
                {data.events.map((evt) => {
                  const isOverdue =
                    !evt.nationals_reported_at &&
                    evt.days_since_event !== null &&
                    evt.days_since_event >= 14;
                  return (
                    <article key={evt.id} className="space-y-3 p-4">
                      <div className="space-y-1">
                        <div className="font-ui text-sm font-bold">
                          {evt.title}
                        </div>
                        <div
                          className="font-tech text-xs uppercase"
                          style={{ color: "var(--brand-ieee-blue)" }}
                        >
                          {EVENT_TYPE_LABELS[evt.event_type] ?? evt.event_type}
                          {evt.location ? ` · ${evt.location}` : ""}
                        </div>
                        <div
                          className="font-tech text-xs tabular-nums"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {formatShortDate(evt.start_time)} ·{" "}
                          {evt.total_volunteer_hours}h · {evt.total_attendees}{" "}
                          total ({evt.hkn_member_count} IEEE-HKN,{" "}
                          {evt.electee_count} Electees, {evt.guest_count} Guests)
                        </div>
                        <div className="font-tech text-xs tabular-nums">
                          {evt.nationals_reported_at ? (
                            <span
                              className="inline-flex items-center gap-1"
                              style={{ color: "var(--status-approved)" }}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Reported {formatShortDate(evt.nationals_reported_at)}
                            </span>
                          ) : isOverdue ? (
                            <span
                              className="inline-flex items-center gap-1 font-bold"
                              style={{ color: "var(--brand-scarlet)" }}
                            >
                              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                              Overdue ({evt.days_since_event}d ago)
                            </span>
                          ) : (
                            <span style={{ color: "var(--text-muted)" }}>
                              Not Reported
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            copyText(
                              evt.id,
                              buildEventReportText(evt, data.selectedSemesterName)
                            )
                          }
                          className="inline-flex min-h-[44px] items-center gap-1 border px-3 font-tech text-xs font-bold uppercase hover:bg-[var(--bg-surface)]"
                          style={{ borderColor: "var(--border-rule)" }}
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {copiedId === evt.id ? "Copied!" : "Copy Report"}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleToggleReported(evt)}
                          className="min-h-[44px] border px-3 font-tech text-xs font-bold uppercase"
                          style={{
                            borderColor: evt.nationals_reported_at
                              ? "var(--border-rule)"
                              : "var(--status-approved)",
                            color: evt.nationals_reported_at
                              ? "var(--text-muted)"
                              : "var(--status-approved)",
                          }}
                        >
                          {evt.nationals_reported_at
                            ? "Unmark"
                            : "Mark Reported"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: ANNUAL CHAPTER REPORT ROLLUP */}
      {activeTab === "annual" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: "Total Events", value: String(data.events.length) },
              {
                label: "Reported to Nationals",
                value: `${reportedCount} / ${data.events.length}`,
              },
              { label: "Total Volunteer Hours", value: `${totalVolunteerHours}h` },
              { label: "Electee Class Size", value: String(data.electees.length) },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="border p-4 space-y-1"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-surface)",
                }}
              >
                <div
                  className="font-tech text-xs font-bold uppercase"
                  style={{ color: "var(--text-muted)" }}
                >
                  {kpi.label}
                </div>
                <div className="font-tech text-2xl font-bold tabular-nums">
                  {kpi.value}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => copyText("annual-md", buildAnnualMarkdown())}
              className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>
                {copiedId === "annual-md"
                  ? "Copied Markdown Summary!"
                  : "Copy Annual Summary"}
              </span>
            </button>
            <button
              type="button"
              onClick={exportAnnualCsv}
              className="inline-flex min-h-[44px] items-center gap-2 border px-4 font-ui text-xs font-bold uppercase tracking-wider"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
              <span>Export Events CSV</span>
            </button>
          </div>

          <div
            role="region"
            tabIndex={0}
            aria-label="Annual report rollup by activity category"
            className="hidden overflow-x-auto border md:block"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <table className="w-full text-left text-xs">
              <thead
                className="border-b font-tech text-xs uppercase tracking-wider"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-muted)",
                }}
              >
                <tr>
                  <th className="px-4 py-3">Activity Category</th>
                  <th className="px-4 py-3">Events</th>
                  <th className="px-4 py-3">Total Attendees</th>
                  <th className="px-4 py-3">Total Volunteer Hours</th>
                  <th className="px-4 py-3">Reported</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-rule)]">
                {rollupByType.map(([type, stats]) => (
                  <tr key={type}>
                    <td className="px-4 py-3 font-ui text-sm font-bold">
                      {EVENT_TYPE_LABELS[type] ?? type}
                    </td>
                    <td className="px-4 py-3 font-tech tabular-nums">{stats.count}</td>
                    <td className="px-4 py-3 font-tech tabular-nums">{stats.attendees}</td>
                    <td className="px-4 py-3 font-tech font-bold tabular-nums">
                      {stats.hours}h
                    </td>
                    <td className="px-4 py-3 font-tech tabular-nums">
                      {stats.reported} / {stats.count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div
            className="divide-y divide-[var(--border-rule)] border md:hidden"
            style={{ borderColor: "var(--border-rule)" }}
          >
            {rollupByType.map(([type, stats]) => (
              <div key={type} className="space-y-1.5 p-4">
                <div className="font-ui text-sm font-bold">
                  {EVENT_TYPE_LABELS[type] ?? type}
                </div>
                <div
                  className="grid grid-cols-2 gap-2 font-tech text-xs tabular-nums"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <div>Events: {stats.count}</div>
                  <div>Attendees: {stats.attendees}</div>
                  <div className="font-bold">Hours: {stats.hours}h</div>
                  <div>
                    Reported: {stats.reported} / {stats.count}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: INDUCTION PORTAL ROSTER */}
      {activeTab === "induction" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Export current electees with their optional IEEE Member Numbers
              for the IEEE-HKN Induction Portal.
            </p>
            <button
              type="button"
              onClick={exportInductionCsv}
              className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
            >
              <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
              <span>Export Induction CSV</span>
            </button>
          </div>

          <div
            role="region"
            tabIndex={0}
            aria-label="Induction portal roster"
            className="hidden overflow-x-auto border md:block"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <table className="w-full text-left text-xs">
              <thead
                className="border-b font-tech text-xs uppercase tracking-wider"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-muted)",
                }}
              >
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Level / Major</th>
                  <th className="px-4 py-3">Grad Term</th>
                  <th className="px-4 py-3">IEEE Member #</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-rule)]">
                {data.electees.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-6 text-center"
                      style={{ color: "var(--text-muted)" }}
                    >
                      No current electees found.
                    </td>
                  </tr>
                ) : (
                  data.electees.map((el) => (
                    <tr key={el.id}>
                      <td className="px-4 py-3 font-ui text-sm font-bold">
                        {el.full_name}
                      </td>
                      <td className="px-4 py-3 font-tech">{el.email}</td>
                      <td className="px-4 py-3">
                        {el.electee_level || "—"} · {el.major || "—"}
                      </td>
                      <td className="px-4 py-3 font-tech tabular-nums">
                        {el.grad_term || "—"}
                      </td>
                      <td className="px-4 py-3 font-tech tabular-nums">
                        {el.ieee_member_number ? (
                          <span className="font-bold">
                            {el.ieee_member_number}
                          </span>
                        ) : (
                          <span style={{ color: "var(--text-muted)" }}>
                            Not set
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div
            className="divide-y divide-[var(--border-rule)] border md:hidden"
            style={{ borderColor: "var(--border-rule)" }}
          >
            {data.electees.length === 0 ? (
              <div
                className="px-4 py-6 text-center text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                No current electees found.
              </div>
            ) : (
              data.electees.map((el) => (
                <div key={el.id} className="space-y-1 p-4">
                  <div className="font-ui text-sm font-bold">{el.full_name}</div>
                  <div
                    className="break-all font-tech text-xs"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {el.email}
                  </div>
                  <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
                    {el.electee_level || "—"} · {el.major || "—"}
                  </div>
                  <div className="font-tech text-xs tabular-nums">
                    Grad: {el.grad_term || "—"} · IEEE #{" "}
                    {el.ieee_member_number ? (
                      <span className="font-bold">{el.ieee_member_number}</span>
                    ) : (
                      <span style={{ color: "var(--text-muted)" }}>Not set</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: VTOOLS OFFICER ROSTER */}
      {activeTab === "officers" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Active Executive Board &amp; Advisors from Leadership CMS, ready
              for IEEE vTools Officer Reporting.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={exportOfficersCsv}
                className="inline-flex min-h-[44px] items-center gap-2 border px-4 font-ui text-xs font-bold uppercase tracking-wider"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
                <span>Export Officer CSV</span>
              </button>
              <a
                href={NATIONALS_LINKS.vtools}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A]"
              >
                <span>Open IEEE vTools</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div
            role="region"
            tabIndex={0}
            aria-label="IEEE vTools officer roster"
            className="hidden overflow-x-auto border md:block"
            style={{ borderColor: "var(--border-rule)" }}
          >
            <table className="w-full text-left text-xs">
              <thead
                className="border-b font-tech text-xs uppercase tracking-wider"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-muted)",
                }}
              >
                <tr>
                  <th className="px-4 py-3">Officer / Advisor</th>
                  <th className="px-4 py-3">Position Title</th>
                  <th className="px-4 py-3">Group</th>
                  <th className="px-4 py-3">Email</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-rule)]">
                {data.officers.map((off) => (
                  <tr key={off.id}>
                    <td className="px-4 py-3 font-ui text-sm font-bold">
                      {off.full_name}
                    </td>
                    <td className="px-4 py-3 font-semibold">{off.role_title}</td>
                    <td className="px-4 py-3 font-tech uppercase">
                      {off.role_group}
                    </td>
                    <td className="px-4 py-3 font-tech">{off.email || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div
            className="divide-y divide-[var(--border-rule)] border md:hidden"
            style={{ borderColor: "var(--border-rule)" }}
          >
            {data.officers.map((off) => (
              <div key={off.id} className="space-y-1 p-4">
                <div className="font-ui text-sm font-bold">{off.full_name}</div>
                <div className="text-xs font-semibold">{off.role_title}</div>
                <div
                  className="font-tech text-xs uppercase"
                  style={{ color: "var(--text-muted)" }}
                >
                  {off.role_group}
                </div>
                <div
                  className="break-all font-tech text-xs"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {off.email || "—"}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
